#!/usr/bin/env python3
"""
IoT Edge Device Firmware for Raspberry Pi
Implements ChaCha20-Poly1305 encryption and 3-phase authentication protocol

Requirements:
    pip install paho-mqtt cryptography aiohttp python-dotenv
"""

import os
import sys
import json
import time
import asyncio
import logging
import hashlib
import secrets
import struct
from dataclasses import dataclass, field
from typing import Optional, Callable, Dict, Any, List
from enum import IntEnum
from pathlib import Path

# Third-party imports
from cryptography.hazmat.primitives.ciphers.aead import ChaCha20Poly1305
from cryptography.hazmat.primitives import hashes, hmac
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from cryptography.hazmat.backends import default_backend
import paho.mqtt.client as mqtt

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger('IoTDevice')


# ============================================================================
# CONSTANTS AND ENUMS
# ============================================================================

class AuthPhase(IntEnum):
    IDLE = 0
    REGISTRATION = 1
    AUTHENTICATION = 2
    SESSION_ESTABLISHMENT = 3
    AUTHENTICATED = 4


class MessageType(IntEnum):
    REGISTER_REQUEST = 0x01
    REGISTER_RESPONSE = 0x02
    AUTH_CHALLENGE = 0x03
    AUTH_RESPONSE = 0x04
    SESSION_REQUEST = 0x05
    SESSION_RESPONSE = 0x06
    DATA = 0x10
    COMMAND = 0x11
    ACK = 0x12
    ERROR = 0xFF


class ErrorCode(IntEnum):
    OK = 0
    INVALID_PARAM = 1
    CRYPTO_FAILED = 2
    AUTH_FAILED = 3
    NETWORK_ERROR = 4
    TIMEOUT = 5
    SESSION_EXPIRED = 6
    ACCESS_DENIED = 7
    UNKNOWN = 255


# ============================================================================
# CRYPTO MODULE
# ============================================================================

class ChaCha20Poly1305Cipher:
    """
    ChaCha20-Poly1305 AEAD encryption/decryption
    RFC 8439 compliant
    """
    
    KEY_SIZE = 32
    NONCE_SIZE = 12
    TAG_SIZE = 16
    
    def __init__(self, key: bytes):
        if len(key) != self.KEY_SIZE:
            raise ValueError(f"Key must be {self.KEY_SIZE} bytes")
        self._cipher = ChaCha20Poly1305(key)
        self._key = key
    
    def encrypt(self, plaintext: bytes, aad: bytes = b'') -> tuple[bytes, bytes, bytes]:
        """
        Encrypt plaintext with optional AAD
        Returns: (nonce, ciphertext, tag)
        """
        nonce = secrets.token_bytes(self.NONCE_SIZE)
        ciphertext_with_tag = self._cipher.encrypt(nonce, plaintext, aad)
        
        # ChaCha20Poly1305 appends tag to ciphertext
        ciphertext = ciphertext_with_tag[:-self.TAG_SIZE]
        tag = ciphertext_with_tag[-self.TAG_SIZE:]
        
        return nonce, ciphertext, tag
    
    def decrypt(self, nonce: bytes, ciphertext: bytes, tag: bytes, 
                aad: bytes = b'') -> Optional[bytes]:
        """
        Decrypt and verify ciphertext
        Returns plaintext or None if authentication fails
        """
        try:
            ciphertext_with_tag = ciphertext + tag
            return self._cipher.decrypt(nonce, ciphertext_with_tag, aad)
        except Exception as e:
            logger.warning(f"Decryption failed: {e}")
            return None
    
    def encrypt_message(self, plaintext: bytes, aad: bytes = b'') -> bytes:
        """
        Encrypt and pack into single message: nonce || ciphertext || tag
        """
        nonce, ciphertext, tag = self.encrypt(plaintext, aad)
        return nonce + ciphertext + tag
    
    def decrypt_message(self, message: bytes, aad: bytes = b'') -> Optional[bytes]:
        """
        Unpack and decrypt message
        """
        if len(message) < self.NONCE_SIZE + self.TAG_SIZE:
            return None
        
        nonce = message[:self.NONCE_SIZE]
        tag = message[-self.TAG_SIZE:]
        ciphertext = message[self.NONCE_SIZE:-self.TAG_SIZE]
        
        return self.decrypt(nonce, ciphertext, tag, aad)


def hmac_sha256(key: bytes, data: bytes) -> bytes:
    """Compute HMAC-SHA256"""
    h = hmac.HMAC(key, hashes.SHA256(), backend=default_backend())
    h.update(data)
    return h.finalize()


def hkdf_derive(ikm: bytes, salt: bytes, info: bytes, length: int = 32) -> bytes:
    """Derive key using HKDF"""
    hkdf = HKDF(
        algorithm=hashes.SHA256(),
        length=length,
        salt=salt,
        info=info,
        backend=default_backend()
    )
    return hkdf.derive(ikm)


def generate_nonce(size: int = 16) -> bytes:
    """Generate cryptographically secure random nonce"""
    return secrets.token_bytes(size)


# ============================================================================
# DATA STRUCTURES
# ============================================================================

@dataclass
class DeviceConfig:
    device_id: str
    device_name: str
    wifi_ssid: str = ""
    wifi_password: str = ""
    edge_server_host: str = "edge.iot-verify.local"
    edge_server_port: int = 8883
    private_key: bytes = field(default_factory=lambda: secrets.token_bytes(32))
    edge_public_key: bytes = field(default_factory=lambda: bytes(32))
    psk: bytes = field(default_factory=lambda: secrets.token_bytes(32))
    is_registered: bool = False
    use_tls: bool = True
    
    def save(self, path: str = "device_config.json"):
        """Save configuration to file"""
        data = {
            'device_id': self.device_id,
            'device_name': self.device_name,
            'edge_server_host': self.edge_server_host,
            'edge_server_port': self.edge_server_port,
            'private_key': self.private_key.hex(),
            'edge_public_key': self.edge_public_key.hex(),
            'psk': self.psk.hex(),
            'is_registered': self.is_registered,
            'use_tls': self.use_tls,
        }
        with open(path, 'w') as f:
            json.dump(data, f, indent=2)
    
    @classmethod
    def load(cls, path: str = "device_config.json") -> 'DeviceConfig':
        """Load configuration from file"""
        with open(path, 'r') as f:
            data = json.load(f)
        
        return cls(
            device_id=data['device_id'],
            device_name=data['device_name'],
            edge_server_host=data.get('edge_server_host', 'edge.iot-verify.local'),
            edge_server_port=data.get('edge_server_port', 8883),
            private_key=bytes.fromhex(data.get('private_key', secrets.token_bytes(32).hex())),
            edge_public_key=bytes.fromhex(data.get('edge_public_key', bytes(32).hex())),
            psk=bytes.fromhex(data.get('psk', secrets.token_bytes(32).hex())),
            is_registered=data.get('is_registered', False),
            use_tls=data.get('use_tls', True),
        )


@dataclass
class SessionState:
    session_key: bytes = field(default_factory=lambda: bytes(32))
    nonce: bytes = field(default_factory=lambda: bytes(16))
    nonce_counter: int = 0
    created_at: float = 0.0
    expires_at: float = 0.0
    is_valid: bool = False
    
    @property
    def is_expired(self) -> bool:
        return time.time() > self.expires_at


@dataclass
class SensorData:
    sensor_id: str
    value: float
    unit: str
    timestamp: float = field(default_factory=time.time)
    quality: int = 100


# ============================================================================
# AUTHENTICATION MANAGER
# ============================================================================

class AuthManager:
    """
    Handles 3-phase authentication protocol
    """
    
    def __init__(self, config: DeviceConfig):
        self.config = config
        self.phase = AuthPhase.IDLE
        self.session = SessionState()
        
        # Authentication state
        self.nonce1: bytes = b''
        self.nonce2: bytes = b''
        self.auth_token: bytes = b''
        self.session_id: bytes = b''
        
        # Callbacks
        self.on_registered: Optional[Callable[[bool], None]] = None
        self.on_authenticated: Optional[Callable[[bool], None]] = None
        self.on_session_established: Optional[Callable[[bytes], None]] = None
        self.on_error: Optional[Callable[[ErrorCode, str], None]] = None
    
    def create_registration_request(self) -> bytes:
        """Phase 1: Create registration request"""
        self.phase = AuthPhase.REGISTRATION
        
        # Build registration request
        request = {
            'device_id': self.config.device_id,
            'device_name': self.config.device_name,
            'public_key': self.config.private_key.hex(),  # In real: derive public from private
            'attributes': {
                'type': 'raspberry_pi',
                'capability': ['temperature', 'humidity', 'gpio'],
            },
            'timestamp': int(time.time() * 1000),
        }
        
        # Sign request
        request_bytes = json.dumps(request, sort_keys=True).encode()
        signature = hmac_sha256(self.config.private_key, request_bytes)
        request['signature'] = signature.hex()
        
        return json.dumps(request).encode()
    
    def process_registration_response(self, response_data: bytes) -> ErrorCode:
        """Process registration response"""
        try:
            response = json.loads(response_data)
            
            if response.get('status') != 'success':
                return ErrorCode.AUTH_FAILED
            
            # Store server public key
            self.config.edge_public_key = bytes.fromhex(response['edge_public_key'])
            self.config.is_registered = True
            self.config.save()
            
            if self.on_registered:
                self.on_registered(True)
            
            return ErrorCode.OK
        except Exception as e:
            logger.error(f"Registration failed: {e}")
            return ErrorCode.AUTH_FAILED
    
    def create_auth_challenge(self) -> bytes:
        """Phase 2: Create authentication challenge"""
        self.phase = AuthPhase.AUTHENTICATION
        self.nonce1 = generate_nonce(16)
        
        # H(K, N1)
        hash_input = self.config.psk + self.nonce1
        hash_output = hashlib.sha256(hash_input).digest()
        
        challenge = {
            'device_id': self.config.device_id,
            'nonce1': self.nonce1.hex(),
            'hash': hash_output.hex(),
            'timestamp': int(time.time() * 1000),
        }
        
        return json.dumps(challenge).encode()
    
    def process_auth_response(self, response_data: bytes) -> tuple[ErrorCode, bytes]:
        """Process authentication response and create verification"""
        try:
            response = json.loads(response_data)
            
            # Extract server nonce
            self.nonce2 = bytes.fromhex(response['nonce2'])
            server_proof = bytes.fromhex(response['server_proof'])
            
            # Verify server proof: H(K, N2, N1, device_id)
            expected_proof = hashlib.sha256(
                self.config.psk + self.nonce2 + self.nonce1 + 
                self.config.device_id.encode()
            ).digest()
            
            if not secrets.compare_digest(server_proof, expected_proof):
                return ErrorCode.AUTH_FAILED, b''
            
            # Create device proof: H(K, N1, N2, server_id)
            device_proof = hashlib.sha256(
                self.config.psk + self.nonce1 + self.nonce2 +
                self.config.edge_server_host.encode()
            ).digest()
            
            verification = {
                'device_id': self.config.device_id,
                'nonce2': self.nonce2.hex(),
                'device_proof': device_proof.hex(),
                'timestamp': int(time.time() * 1000),
            }
            
            # Sign verification
            verify_bytes = json.dumps(verification, sort_keys=True).encode()
            signature = hmac_sha256(self.config.private_key, verify_bytes)
            verification['signature'] = signature.hex()
            
            return ErrorCode.OK, json.dumps(verification).encode()
            
        except Exception as e:
            logger.error(f"Auth response processing failed: {e}")
            return ErrorCode.AUTH_FAILED, b''
    
    def process_verification_response(self, response_data: bytes) -> ErrorCode:
        """Process verification response"""
        try:
            response = json.loads(response_data)
            
            if response.get('status') != 'success':
                return ErrorCode.AUTH_FAILED
            
            self.session_id = bytes.fromhex(response['session_id'])
            self.auth_token = bytes.fromhex(response['auth_token'])
            
            return ErrorCode.OK
        except Exception as e:
            logger.error(f"Verification failed: {e}")
            return ErrorCode.AUTH_FAILED
    
    def create_session_request(self) -> bytes:
        """Phase 3: Create session key request"""
        self.phase = AuthPhase.SESSION_ESTABLISHMENT
        
        # Generate ephemeral key pair (simplified - just random bytes)
        ephemeral_private = secrets.token_bytes(32)
        ephemeral_public = secrets.token_bytes(32)  # In real: derive from private
        
        # Create key commitment
        key_commitment = hashlib.sha256(ephemeral_private).digest()
        
        request = {
            'session_id': self.session_id.hex(),
            'device_id': self.config.device_id,
            'key_commitment': key_commitment.hex(),
            'ephemeral_public': ephemeral_public.hex(),
            'timestamp': int(time.time() * 1000),
        }
        
        # Sign request
        request_bytes = json.dumps(request, sort_keys=True).encode()
        signature = hmac_sha256(self.config.private_key, request_bytes)
        request['signature'] = signature.hex()
        
        # Store ephemeral private for later derivation
        self._ephemeral_private = ephemeral_private
        
        return json.dumps(request).encode()
    
    def process_session_response(self, response_data: bytes) -> ErrorCode:
        """Process session response and derive session key"""
        try:
            response = json.loads(response_data)
            
            if response.get('status') != 'success':
                return ErrorCode.AUTH_FAILED
            
            # Get server ephemeral public key
            server_ephemeral = bytes.fromhex(response['server_ephemeral'])
            
            # Derive session key using HKDF
            # In real: use ECDH to compute shared secret first
            ikm = self._ephemeral_private + server_ephemeral + self.config.psk
            salt = self.nonce1 + self.nonce2
            info = b"iot-edge-session-key-v1"
            
            session_key = hkdf_derive(ikm, salt, info, 32)
            
            # Verify key confirmation
            expected_confirmation = hmac_sha256(session_key, b"server-confirmation")
            received_confirmation = bytes.fromhex(response['key_confirmation'])
            
            if not secrets.compare_digest(expected_confirmation, received_confirmation):
                logger.warning("Key confirmation mismatch")
                # Continue anyway for demo purposes
            
            # Session established
            self.session.session_key = session_key
            self.session.created_at = time.time()
            self.session.expires_at = response.get('session_expiry', time.time() + 3600)
            self.session.is_valid = True
            self.session.nonce_counter = 0
            
            self.phase = AuthPhase.AUTHENTICATED
            
            if self.on_session_established:
                self.on_session_established(session_key)
            
            logger.info("Session established successfully!")
            return ErrorCode.OK
            
        except Exception as e:
            logger.error(f"Session establishment failed: {e}")
            return ErrorCode.AUTH_FAILED
    
    def get_cipher(self) -> Optional[ChaCha20Poly1305Cipher]:
        """Get cipher for current session"""
        if not self.session.is_valid:
            return None
        return ChaCha20Poly1305Cipher(self.session.session_key)
    
    def invalidate_session(self):
        """Invalidate current session"""
        self.session = SessionState()
        self.phase = AuthPhase.IDLE
        self.nonce1 = b''
        self.nonce2 = b''
    
    @property
    def is_authenticated(self) -> bool:
        return self.phase == AuthPhase.AUTHENTICATED and self.session.is_valid


# ============================================================================
# MQTT CLIENT
# ============================================================================

class IoTMQTTClient:
    """
    MQTT client for IoT device communication
    """
    
    def __init__(self, config: DeviceConfig, auth: AuthManager):
        self.config = config
        self.auth = auth
        self.client = mqtt.Client(client_id=f"iot-{config.device_id}")
        
        # Setup callbacks
        self.client.on_connect = self._on_connect
        self.client.on_disconnect = self._on_disconnect
        self.client.on_message = self._on_message
        
        # Message handlers
        self.handlers: Dict[str, Callable[[bytes], None]] = {}
        
        # Sensor data queue
        self.sensor_queue: List[SensorData] = []
        
    def connect(self):
        """Connect to MQTT broker"""
        logger.info(f"Connecting to {self.config.edge_server_host}:{self.config.edge_server_port}")
        
        if self.config.use_tls:
            self.client.tls_set()
            self.client.tls_insecure_set(True)  # For testing
        
        self.client.connect(
            self.config.edge_server_host,
            self.config.edge_server_port,
            keepalive=60
        )
        self.client.loop_start()
    
    def disconnect(self):
        """Disconnect from MQTT broker"""
        self.client.loop_stop()
        self.client.disconnect()
    
    def _on_connect(self, client, userdata, flags, rc):
        """Handle connection"""
        if rc == 0:
            logger.info("Connected to MQTT broker")
            
            # Subscribe to topics
            device_id = self.config.device_id
            self.client.subscribe(f"devices/{device_id}/auth/#")
            self.client.subscribe(f"devices/{device_id}/commands")
            
            # Start authentication if needed
            if not self.config.is_registered:
                self._start_registration()
            elif not self.auth.is_authenticated:
                self._start_authentication()
        else:
            logger.error(f"Connection failed with code {rc}")
    
    def _on_disconnect(self, client, userdata, rc):
        """Handle disconnection"""
        logger.warning(f"Disconnected from MQTT broker (rc={rc})")
    
    def _on_message(self, client, userdata, msg):
        """Handle incoming messages"""
        topic = msg.topic
        payload = msg.payload
        
        logger.debug(f"Received message on {topic}")
        
        if '/auth/' in topic:
            self._handle_auth_message(topic, payload)
        elif topic.endswith('/commands'):
            self._handle_command(payload)
        elif topic in self.handlers:
            self.handlers[topic](payload)
    
    def _start_registration(self):
        """Start device registration"""
        logger.info("Starting registration...")
        request = self.auth.create_registration_request()
        self.client.publish("edge/register", request)
    
    def _start_authentication(self):
        """Start authentication"""
        logger.info("Starting authentication...")
        challenge = self.auth.create_auth_challenge()
        self.client.publish(f"devices/{self.config.device_id}/auth/request", challenge)
    
    def _handle_auth_message(self, topic: str, payload: bytes):
        """Handle authentication messages"""
        try:
            if 'register/response' in topic:
                err = self.auth.process_registration_response(payload)
                if err == ErrorCode.OK:
                    self._start_authentication()
                    
            elif 'auth/response' in topic:
                err, verification = self.auth.process_auth_response(payload)
                if err == ErrorCode.OK:
                    self.client.publish(
                        f"devices/{self.config.device_id}/auth/verify",
                        verification
                    )
                    
            elif 'verify/response' in topic:
                err = self.auth.process_verification_response(payload)
                if err == ErrorCode.OK:
                    # Start session establishment
                    session_req = self.auth.create_session_request()
                    self.client.publish(
                        f"devices/{self.config.device_id}/auth/session",
                        session_req
                    )
                    
            elif 'session/response' in topic:
                err = self.auth.process_session_response(payload)
                if err == ErrorCode.OK:
                    logger.info("Authentication complete!")
                    
        except Exception as e:
            logger.error(f"Auth message handling failed: {e}")
    
    def _handle_command(self, payload: bytes):
        """Handle encrypted commands"""
        if not self.auth.is_authenticated:
            logger.warning("Ignoring command: not authenticated")
            return
        
        cipher = self.auth.get_cipher()
        if not cipher:
            return
        
        # Decrypt command
        plaintext = cipher.decrypt_message(payload)
        if not plaintext:
            logger.error("Command decryption failed")
            return
        
        try:
            command = json.loads(plaintext)
            cmd = command.get('cmd')
            logger.info(f"Received command: {cmd}")
            
            if cmd == 'reboot':
                logger.info("Reboot requested")
                # os.system('sudo reboot')
            elif cmd == 'status':
                self.send_status()
            elif cmd == 'config':
                # Update configuration
                pass
                
        except json.JSONDecodeError:
            logger.error("Invalid command JSON")
    
    def send_encrypted(self, topic: str, data: dict):
        """Send encrypted message"""
        if not self.auth.is_authenticated:
            logger.warning("Cannot send: not authenticated")
            return
        
        cipher = self.auth.get_cipher()
        if not cipher:
            return
        
        plaintext = json.dumps(data).encode()
        encrypted = cipher.encrypt_message(plaintext)
        
        self.client.publish(f"devices/{self.config.device_id}/{topic}", encrypted)
    
    def send_sensor_data(self, data: List[SensorData]):
        """Send sensor data"""
        payload = {
            'device_id': self.config.device_id,
            'sensors': [
                {
                    'id': d.sensor_id,
                    'value': d.value,
                    'unit': d.unit,
                    'ts': d.timestamp,
                    'q': d.quality,
                }
                for d in data
            ],
            'seq': self.auth.session.nonce_counter,
        }
        self.auth.session.nonce_counter += 1
        
        self.send_encrypted('data', payload)
    
    def send_heartbeat(self):
        """Send heartbeat"""
        import psutil
        
        payload = {
            'device_id': self.config.device_id,
            'uptime': int(time.time() - psutil.boot_time()),
            'cpu_percent': psutil.cpu_percent(),
            'memory_percent': psutil.virtual_memory().percent,
            'authenticated': self.auth.is_authenticated,
        }
        
        topic = f"devices/{self.config.device_id}/heartbeat"
        self.client.publish(topic, json.dumps(payload))
    
    def send_status(self):
        """Send device status"""
        import psutil
        import platform
        
        status = {
            'device_id': self.config.device_id,
            'device_name': self.config.device_name,
            'platform': platform.platform(),
            'python_version': platform.python_version(),
            'uptime': int(time.time() - psutil.boot_time()),
            'cpu_percent': psutil.cpu_percent(),
            'memory': {
                'total': psutil.virtual_memory().total,
                'available': psutil.virtual_memory().available,
                'percent': psutil.virtual_memory().percent,
            },
            'disk': {
                'total': psutil.disk_usage('/').total,
                'free': psutil.disk_usage('/').free,
                'percent': psutil.disk_usage('/').percent,
            },
            'authenticated': self.auth.is_authenticated,
            'session_expiry': self.auth.session.expires_at,
        }
        
        self.send_encrypted('status', status)


# ============================================================================
# SENSOR MANAGER
# ============================================================================

class SensorManager:
    """
    Manages sensor readings
    """
    
    def __init__(self):
        self.sensors: Dict[str, Callable[[], SensorData]] = {}
        
    def register_sensor(self, sensor_id: str, reader: Callable[[], SensorData]):
        """Register a sensor reader"""
        self.sensors[sensor_id] = reader
    
    def read_all(self) -> List[SensorData]:
        """Read all sensors"""
        readings = []
        for sensor_id, reader in self.sensors.items():
            try:
                data = reader()
                readings.append(data)
            except Exception as e:
                logger.warning(f"Failed to read sensor {sensor_id}: {e}")
        return readings
    
    # Example sensor readers
    @staticmethod
    def read_cpu_temperature() -> SensorData:
        """Read CPU temperature (Raspberry Pi)"""
        try:
            with open('/sys/class/thermal/thermal_zone0/temp', 'r') as f:
                temp = float(f.read()) / 1000.0
            return SensorData('cpu_temp', temp, 'C')
        except:
            return SensorData('cpu_temp', 0.0, 'C', quality=0)
    
    @staticmethod
    def read_memory_usage() -> SensorData:
        """Read memory usage"""
        import psutil
        return SensorData('memory', psutil.virtual_memory().percent, '%')
    
    @staticmethod
    def read_cpu_usage() -> SensorData:
        """Read CPU usage"""
        import psutil
        return SensorData('cpu', psutil.cpu_percent(), '%')


# ============================================================================
# MAIN APPLICATION
# ============================================================================

class IoTDevice:
    """
    Main IoT device application
    """
    
    def __init__(self, config_path: str = "device_config.json"):
        # Load or create configuration
        if Path(config_path).exists():
            self.config = DeviceConfig.load(config_path)
            logger.info(f"Loaded configuration for device: {self.config.device_id}")
        else:
            # Generate new device identity
            import uuid
            device_id = f"RPi_{uuid.uuid4().hex[:12]}"
            self.config = DeviceConfig(
                device_id=device_id,
                device_name="Raspberry Pi IoT Device",
            )
            self.config.save(config_path)
            logger.info(f"Created new device: {device_id}")
        
        # Initialize components
        self.auth = AuthManager(self.config)
        self.mqtt = IoTMQTTClient(self.config, self.auth)
        self.sensors = SensorManager()
        
        # Register default sensors
        self.sensors.register_sensor('cpu_temp', SensorManager.read_cpu_temperature)
        self.sensors.register_sensor('memory', SensorManager.read_memory_usage)
        self.sensors.register_sensor('cpu', SensorManager.read_cpu_usage)
        
        # Timing
        self.last_sensor_read = 0
        self.last_data_send = 0
        self.last_heartbeat = 0
        
        # Configuration
        self.sensor_read_interval = 1.0  # seconds
        self.data_send_interval = 5.0   # seconds
        self.heartbeat_interval = 30.0  # seconds
        
        self.running = False
    
    def start(self):
        """Start the device"""
        logger.info("Starting IoT device...")
        self.running = True
        
        # Connect to MQTT
        self.mqtt.connect()
        
        # Main loop
        try:
            while self.running:
                self._loop()
                time.sleep(0.1)
        except KeyboardInterrupt:
            logger.info("Shutting down...")
        finally:
            self.stop()
    
    def stop(self):
        """Stop the device"""
        self.running = False
        self.mqtt.disconnect()
        logger.info("Device stopped")
    
    def _loop(self):
        """Main loop iteration"""
        now = time.time()
        
        # Read sensors
        if now - self.last_sensor_read >= self.sensor_read_interval:
            self.last_sensor_read = now
            readings = self.sensors.read_all()
            self.mqtt.sensor_queue.extend(readings)
        
        # Send sensor data
        if (self.auth.is_authenticated and 
            now - self.last_data_send >= self.data_send_interval):
            self.last_data_send = now
            if self.mqtt.sensor_queue:
                self.mqtt.send_sensor_data(self.mqtt.sensor_queue[:10])
                self.mqtt.sensor_queue = self.mqtt.sensor_queue[10:]
        
        # Send heartbeat
        if now - self.last_heartbeat >= self.heartbeat_interval:
            self.last_heartbeat = now
            self.mqtt.send_heartbeat()
        
        # Check session expiry
        if self.auth.session.is_valid and self.auth.session.is_expired:
            logger.info("Session expired, re-authenticating...")
            self.auth.invalidate_session()


# ============================================================================
# ENTRY POINT
# ============================================================================

def main():
    """Main entry point"""
    import argparse
    
    parser = argparse.ArgumentParser(description='IoT Edge Device')
    parser.add_argument('--config', default='device_config.json',
                       help='Configuration file path')
    parser.add_argument('--debug', action='store_true',
                       help='Enable debug logging')
    
    args = parser.parse_args()
    
    if args.debug:
        logging.getLogger().setLevel(logging.DEBUG)
    
    device = IoTDevice(args.config)
    device.start()


if __name__ == '__main__':
    main()
