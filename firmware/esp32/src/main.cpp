/*
 * Main IoT Device Application for ESP32
 * Complete implementation of edge authentication system
 */

#include <Arduino.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <Preferences.h>
#include <esp_system.h>
#include <esp_random.h>

#include "config.h"
#include "crypto/chacha20_poly1305.h"
#include "protocol/auth_protocol.h"

// ============================================================================
// GLOBAL OBJECTS
// ============================================================================

WiFiClientSecure wifiClient;
PubSubClient mqttClient(wifiClient);
Preferences preferences;

// Device state
DeviceConfig deviceConfig;
SessionState sessionState;
AuthManager authManager;

// Communication buffers
uint8_t txBuffer[TX_BUFFER_SIZE];
uint8_t rxBuffer[RX_BUFFER_SIZE];

// Timing
unsigned long lastHeartbeat = 0;
unsigned long lastSensorRead = 0;
unsigned long lastDataSend = 0;
unsigned long lastReconnectAttempt = 0;

// Sensor data queue
SensorData sensorQueue[SENSOR_DATA_QUEUE_SIZE];
int sensorQueueHead = 0;
int sensorQueueTail = 0;

// ============================================================================
// FORWARD DECLARATIONS
// ============================================================================

void setupWiFi();
void setupMQTT();
void loadConfiguration();
void saveConfiguration();
void generateDeviceKeys();
void mqttCallback(char* topic, byte* payload, unsigned int length);
bool reconnectMQTT();
void processAuthMessage(const uint8_t* data, size_t len);
void sendEncryptedData(const char* topic, const uint8_t* data, size_t len);
void readSensors();
void transmitSensorData();
void sendHeartbeat();

// ============================================================================
// CRYPTO HELPER IMPLEMENTATIONS
// ============================================================================

void auth_random_bytes(uint8_t *buffer, size_t len) {
    esp_fill_random(buffer, len);
}

uint64_t auth_get_timestamp(void) {
    // Returns milliseconds since boot
    // In production, sync with NTP for real timestamps
    return (uint64_t)millis();
}

// Simple HMAC-SHA256 implementation
// In production, use mbedtls or hardware acceleration
extern "C" {
    #include "mbedtls/md.h"
}

void auth_hmac_sha256(uint8_t output[32],
                       const uint8_t *key, size_t key_len,
                       const uint8_t *data, size_t data_len) {
    mbedtls_md_context_t ctx;
    mbedtls_md_init(&ctx);
    mbedtls_md_setup(&ctx, mbedtls_md_info_from_type(MBEDTLS_MD_SHA256), 1);
    mbedtls_md_hmac_starts(&ctx, key, key_len);
    mbedtls_md_hmac_update(&ctx, data, data_len);
    mbedtls_md_hmac_finish(&ctx, output);
    mbedtls_md_free(&ctx);
}

// ============================================================================
// SETUP
// ============================================================================

void setup() {
    // Initialize serial for debugging
    Serial.begin(DEBUG_SERIAL_BAUD);
    delay(1000);
    
    DEBUG_PRINTLN("\n");
    DEBUG_PRINTLN("=================================");
    DEBUG_PRINTLN("  IoT Edge Authentication Device");
    DEBUG_PRINTLN("  Firmware Version: " FIRMWARE_VERSION);
    DEBUG_PRINTLN("=================================");
    
    // Initialize NVS
    preferences.begin("iot-config", false);
    
    // Load or generate configuration
    loadConfiguration();
    
    // Initialize authentication manager
    auth_init(&authManager);
    auth_set_credentials(&authManager, 
                         (uint8_t*)deviceConfig.device_id,
                         deviceConfig.device_private_key,
                         deviceConfig.edge_public_key); // Using as PSK for now
    
    // Setup WiFi connection
    setupWiFi();
    
    // Setup MQTT
    setupMQTT();
    
    // Initialize session state
    memset(&sessionState, 0, sizeof(sessionState));
    sessionState.is_valid = false;
    
    DEBUG_PRINTLN("Setup complete!");
}

// ============================================================================
// MAIN LOOP
// ============================================================================

void loop() {
    unsigned long now = millis();
    
    // Maintain WiFi connection
    if (WiFi.status() != WL_CONNECTED) {
        DEBUG_PRINTLN("WiFi disconnected, reconnecting...");
        setupWiFi();
    }
    
    // Maintain MQTT connection
    if (!mqttClient.connected()) {
        if (now - lastReconnectAttempt > RECONNECT_INTERVAL_MS) {
            lastReconnectAttempt = now;
            if (reconnectMQTT()) {
                lastReconnectAttempt = 0;
            }
        }
    } else {
        // Process incoming MQTT messages
        mqttClient.loop();
    }
    
    // Read sensors periodically
    if (now - lastSensorRead > SENSOR_READ_INTERVAL_MS) {
        lastSensorRead = now;
        readSensors();
    }
    
    // Transmit sensor data if authenticated
    if (sessionState.is_valid && now - lastDataSend > DATA_SEND_INTERVAL_MS) {
        lastDataSend = now;
        transmitSensorData();
    }
    
    // Send heartbeat
    if (now - lastHeartbeat > HEARTBEAT_INTERVAL_MS) {
        lastHeartbeat = now;
        sendHeartbeat();
    }
    
    // Check session expiry
    if (sessionState.is_valid && now > sessionState.expires_at) {
        DEBUG_PRINTLN("Session expired, re-authenticating...");
        sessionState.is_valid = false;
        auth_invalidate_session(&authManager);
    }
    
    // Small delay to prevent watchdog issues
    delay(10);
}

// ============================================================================
// WIFI SETUP
// ============================================================================

void setupWiFi() {
    DEBUG_PRINTF("Connecting to WiFi: %s\n", deviceConfig.wifi_ssid);
    
    WiFi.mode(WIFI_STA);
    WiFi.begin(deviceConfig.wifi_ssid, deviceConfig.wifi_password);
    
    int attempts = 0;
    while (WiFi.status() != WL_CONNECTED && attempts < 30) {
        delay(500);
        DEBUG_PRINT(".");
        attempts++;
    }
    
    if (WiFi.status() == WL_CONNECTED) {
        DEBUG_PRINTLN("\nWiFi connected!");
        DEBUG_PRINTF("IP Address: %s\n", WiFi.localIP().toString().c_str());
        DEBUG_PRINTF("Signal strength: %d dBm\n", WiFi.RSSI());
    } else {
        DEBUG_PRINTLN("\nWiFi connection failed!");
    }
}

// ============================================================================
// MQTT SETUP
// ============================================================================

void setupMQTT() {
    // Configure TLS
    if (deviceConfig.use_tls) {
        wifiClient.setInsecure(); // For testing - use proper certs in production
    }
    
    mqttClient.setServer(deviceConfig.edge_server_host, deviceConfig.edge_server_port);
    mqttClient.setCallback(mqttCallback);
    mqttClient.setBufferSize(MSG_BUFFER_SIZE);
}

bool reconnectMQTT() {
    DEBUG_PRINTLN("Attempting MQTT connection...");
    
    // Create client ID
    String clientId = "iot-device-";
    clientId += String((char*)deviceConfig.device_id);
    
    // Attempt to connect
    if (mqttClient.connect(clientId.c_str())) {
        DEBUG_PRINTLN("MQTT connected!");
        
        // Subscribe to device-specific topics
        String authTopic = "devices/" + String((char*)deviceConfig.device_id) + "/auth";
        String cmdTopic = "devices/" + String((char*)deviceConfig.device_id) + "/commands";
        
        mqttClient.subscribe(authTopic.c_str());
        mqttClient.subscribe(cmdTopic.c_str());
        
        DEBUG_PRINTF("Subscribed to: %s\n", authTopic.c_str());
        DEBUG_PRINTF("Subscribed to: %s\n", cmdTopic.c_str());
        
        // Start authentication if not registered
        if (!deviceConfig.is_registered) {
            startRegistration();
        } else if (!sessionState.is_valid) {
            startAuthentication();
        }
        
        return true;
    } else {
        DEBUG_PRINTF("MQTT connection failed, rc=%d\n", mqttClient.state());
        return false;
    }
}

// ============================================================================
// MQTT CALLBACK
// ============================================================================

void mqttCallback(char* topic, byte* payload, unsigned int length) {
    DEBUG_PRINTF("Message received on topic: %s (len=%d)\n", topic, length);
    
    String topicStr = String(topic);
    
    // Check if it's an auth response
    if (topicStr.endsWith("/auth")) {
        processAuthMessage(payload, length);
    }
    // Check if it's a command
    else if (topicStr.endsWith("/commands")) {
        processCommand(payload, length);
    }
}

// ============================================================================
// AUTHENTICATION PROTOCOL
// ============================================================================

void startRegistration() {
    DEBUG_PRINTLN("Starting device registration (Phase 1)...");
    
    RegistrationRequest request;
    ErrorCode err = auth_start_registration(&authManager, &request);
    
    if (err != ERR_OK) {
        DEBUG_PRINTF("Failed to create registration request: %d\n", err);
        return;
    }
    
    // Publish registration request
    String topic = "edge/register";
    mqttClient.publish(topic.c_str(), (uint8_t*)&request, sizeof(request));
    
    DEBUG_PRINTLN("Registration request sent");
}

void startAuthentication() {
    DEBUG_PRINTLN("Starting authentication (Phase 2)...");
    
    AuthChallengeRequest request;
    ErrorCode err = auth_start_authentication(&authManager, &request);
    
    if (err != ERR_OK) {
        DEBUG_PRINTF("Failed to create auth challenge: %d\n", err);
        return;
    }
    
    // Publish authentication request
    String topic = "devices/" + String((char*)deviceConfig.device_id) + "/auth/request";
    mqttClient.publish(topic.c_str(), (uint8_t*)&request, sizeof(request));
    
    DEBUG_PRINTLN("Authentication challenge sent");
}

void processAuthMessage(const uint8_t* data, size_t len) {
    // Parse message header
    if (len < sizeof(MessageHeader)) {
        DEBUG_PRINTLN("Invalid auth message: too short");
        return;
    }
    
    MessageHeader* header = (MessageHeader*)data;
    const uint8_t* payload = data + sizeof(MessageHeader);
    size_t payloadLen = len - sizeof(MessageHeader);
    
    switch (header->type) {
        case MSG_TYPE_REGISTER_RESPONSE: {
            DEBUG_PRINTLN("Processing registration response...");
            if (payloadLen >= sizeof(RegistrationResponse)) {
                RegistrationResponse* response = (RegistrationResponse*)payload;
                ErrorCode err = auth_process_registration(&authManager, response);
                
                if (err == ERR_OK) {
                    DEBUG_PRINTLN("Registration successful!");
                    deviceConfig.is_registered = true;
                    memcpy(deviceConfig.edge_public_key, response->edge_public_key, 32);
                    saveConfiguration();
                    
                    // Start authentication
                    startAuthentication();
                } else {
                    DEBUG_PRINTF("Registration failed: %d\n", err);
                }
            }
            break;
        }
        
        case MSG_TYPE_AUTH_RESPONSE: {
            DEBUG_PRINTLN("Processing auth challenge response...");
            if (payloadLen >= sizeof(AuthChallengeResponse)) {
                AuthChallengeResponse* response = (AuthChallengeResponse*)payload;
                AuthVerifyRequest verifyReq;
                
                ErrorCode err = auth_process_challenge(&authManager, response, &verifyReq);
                
                if (err == ERR_OK) {
                    // Send verification
                    String topic = "devices/" + String((char*)deviceConfig.device_id) + "/auth/verify";
                    mqttClient.publish(topic.c_str(), (uint8_t*)&verifyReq, sizeof(verifyReq));
                    DEBUG_PRINTLN("Verification request sent");
                } else {
                    DEBUG_PRINTF("Challenge processing failed: %d\n", err);
                }
            }
            break;
        }
        
        case MSG_TYPE_SESSION_RESPONSE: {
            DEBUG_PRINTLN("Processing session response...");
            if (payloadLen >= sizeof(SessionKeyResponse)) {
                SessionKeyResponse* response = (SessionKeyResponse*)payload;
                ErrorCode err = auth_process_session(&authManager, response);
                
                if (err == ERR_OK) {
                    DEBUG_PRINTLN("Session established successfully!");
                    
                    // Copy session key
                    auth_get_session_key(&authManager, sessionState.session_key);
                    sessionState.expires_at = auth_get_session_expiry(&authManager);
                    sessionState.is_valid = true;
                    sessionState.created_at = millis();
                    sessionState.nonce_counter = 0;
                    
                    DEBUG_PRINTF("Session valid until: %llu\n", sessionState.expires_at);
                } else {
                    DEBUG_PRINTF("Session establishment failed: %d\n", err);
                }
            }
            break;
        }
        
        default:
            DEBUG_PRINTF("Unknown auth message type: %02X\n", header->type);
    }
}

// ============================================================================
// COMMAND PROCESSING
// ============================================================================

void processCommand(const uint8_t* data, size_t len) {
    if (!sessionState.is_valid) {
        DEBUG_PRINTLN("Ignoring command: not authenticated");
        return;
    }
    
    // Decrypt command
    if (len < POLY1305_TAG_SIZE + CHACHA20_NONCE_SIZE) {
        DEBUG_PRINTLN("Invalid command: too short");
        return;
    }
    
    const uint8_t* nonce = data;
    const uint8_t* ciphertext = data + CHACHA20_NONCE_SIZE;
    size_t ciphertextLen = len - CHACHA20_NONCE_SIZE - POLY1305_TAG_SIZE;
    const uint8_t* tag = data + len - POLY1305_TAG_SIZE;
    
    uint8_t plaintext[256];
    if (!chacha20_poly1305_decrypt(plaintext, sessionState.session_key, nonce,
                                    ciphertext, ciphertextLen, tag, NULL, 0)) {
        DEBUG_PRINTLN("Command decryption failed!");
        return;
    }
    
    // Parse command JSON
    StaticJsonDocument<256> doc;
    DeserializationError error = deserializeJson(doc, plaintext, ciphertextLen);
    
    if (error) {
        DEBUG_PRINTLN("Failed to parse command JSON");
        return;
    }
    
    const char* cmd = doc["cmd"];
    DEBUG_PRINTF("Received command: %s\n", cmd);
    
    // Execute command
    if (strcmp(cmd, "reboot") == 0) {
        DEBUG_PRINTLN("Rebooting device...");
        ESP.restart();
    }
    else if (strcmp(cmd, "status") == 0) {
        sendDeviceStatus();
    }
    else if (strcmp(cmd, "config") == 0) {
        // Update configuration
        if (doc.containsKey("interval")) {
            // Update sensor interval
        }
    }
    else {
        DEBUG_PRINTF("Unknown command: %s\n", cmd);
    }
}

// ============================================================================
// SENSOR READING
// ============================================================================

void readSensors() {
    // Example: Read built-in temperature sensor (ESP32)
    SensorData data;
    
    strcpy(data.sensor_id, "temp_internal");
    data.value = temperatureRead(); // Internal temp sensor
    strcpy(data.unit, "C");
    data.timestamp = millis();
    data.quality = 100;
    
    // Add to queue
    int nextTail = (sensorQueueTail + 1) % SENSOR_DATA_QUEUE_SIZE;
    if (nextTail != sensorQueueHead) {
        sensorQueue[sensorQueueTail] = data;
        sensorQueueTail = nextTail;
    }
    
    // You can add more sensors here:
    // - DHT22 (temperature/humidity)
    // - BMP280 (pressure)
    // - Light sensors
    // - Motion sensors
    // etc.
}

// ============================================================================
// DATA TRANSMISSION
// ============================================================================

void transmitSensorData() {
    if (!sessionState.is_valid) {
        DEBUG_PRINTLN("Cannot transmit: not authenticated");
        return;
    }
    
    // Check if we have data to send
    if (sensorQueueHead == sensorQueueTail) {
        return; // Queue empty
    }
    
    // Build JSON payload
    StaticJsonDocument<512> doc;
    JsonArray sensors = doc.createNestedArray("sensors");
    
    int count = 0;
    while (sensorQueueHead != sensorQueueTail && count < 5) {
        SensorData* data = &sensorQueue[sensorQueueHead];
        
        JsonObject sensor = sensors.createNestedObject();
        sensor["id"] = data->sensor_id;
        sensor["value"] = data->value;
        sensor["unit"] = data->unit;
        sensor["ts"] = data->timestamp;
        sensor["q"] = data->quality;
        
        sensorQueueHead = (sensorQueueHead + 1) % SENSOR_DATA_QUEUE_SIZE;
        count++;
    }
    
    doc["device_id"] = (char*)deviceConfig.device_id;
    doc["seq"] = sessionState.nonce_counter++;
    
    // Serialize JSON
    char jsonBuffer[512];
    size_t jsonLen = serializeJson(doc, jsonBuffer, sizeof(jsonBuffer));
    
    // Encrypt with ChaCha20-Poly1305
    uint8_t nonce[CHACHA20_NONCE_SIZE];
    auth_random_bytes(nonce, sizeof(nonce));
    
    uint8_t ciphertext[512];
    uint8_t tag[POLY1305_TAG_SIZE];
    
    chacha20_poly1305_encrypt(ciphertext, tag,
                              sessionState.session_key, nonce,
                              (uint8_t*)jsonBuffer, jsonLen,
                              NULL, 0);
    
    // Build encrypted message: nonce || ciphertext || tag
    uint8_t message[12 + 512 + 16];
    memcpy(message, nonce, 12);
    memcpy(message + 12, ciphertext, jsonLen);
    memcpy(message + 12 + jsonLen, tag, 16);
    
    // Publish encrypted data
    String topic = "devices/" + String((char*)deviceConfig.device_id) + "/data";
    mqttClient.publish(topic.c_str(), message, 12 + jsonLen + 16);
    
    DEBUG_PRINTF("Transmitted %d sensor readings\n", count);
}

void sendHeartbeat() {
    if (!mqttClient.connected()) return;
    
    StaticJsonDocument<128> doc;
    doc["device_id"] = (char*)deviceConfig.device_id;
    doc["uptime"] = millis() / 1000;
    doc["heap_free"] = ESP.getFreeHeap();
    doc["rssi"] = WiFi.RSSI();
    doc["authenticated"] = sessionState.is_valid;
    
    char buffer[128];
    size_t len = serializeJson(doc, buffer, sizeof(buffer));
    
    String topic = "devices/" + String((char*)deviceConfig.device_id) + "/heartbeat";
    mqttClient.publish(topic.c_str(), buffer);
}

void sendDeviceStatus() {
    StaticJsonDocument<256> doc;
    doc["device_id"] = (char*)deviceConfig.device_id;
    doc["firmware"] = FIRMWARE_VERSION;
    doc["uptime"] = millis() / 1000;
    doc["heap_free"] = ESP.getFreeHeap();
    doc["heap_total"] = ESP.getHeapSize();
    doc["rssi"] = WiFi.RSSI();
    doc["ip"] = WiFi.localIP().toString();
    doc["mac"] = WiFi.macAddress();
    doc["authenticated"] = sessionState.is_valid;
    doc["session_expiry"] = sessionState.expires_at;
    
    char buffer[256];
    size_t len = serializeJson(doc, buffer, sizeof(buffer));
    
    // Send encrypted if authenticated
    if (sessionState.is_valid) {
        sendEncryptedData("status", (uint8_t*)buffer, len);
    } else {
        String topic = "devices/" + String((char*)deviceConfig.device_id) + "/status";
        mqttClient.publish(topic.c_str(), buffer);
    }
}

void sendEncryptedData(const char* subtopic, const uint8_t* data, size_t len) {
    uint8_t nonce[CHACHA20_NONCE_SIZE];
    auth_random_bytes(nonce, sizeof(nonce));
    
    uint8_t ciphertext[512];
    uint8_t tag[POLY1305_TAG_SIZE];
    
    chacha20_poly1305_encrypt(ciphertext, tag,
                              sessionState.session_key, nonce,
                              data, len, NULL, 0);
    
    uint8_t message[12 + 512 + 16];
    memcpy(message, nonce, 12);
    memcpy(message + 12, ciphertext, len);
    memcpy(message + 12 + len, tag, 16);
    
    String topic = "devices/" + String((char*)deviceConfig.device_id) + "/" + subtopic;
    mqttClient.publish(topic.c_str(), message, 12 + len + 16);
}

// ============================================================================
// CONFIGURATION MANAGEMENT
// ============================================================================

void loadConfiguration() {
    DEBUG_PRINTLN("Loading configuration...");
    
    // Check if first boot
    bool firstBoot = !preferences.getBool("initialized", false);
    
    if (firstBoot) {
        DEBUG_PRINTLN("First boot - generating device credentials");
        
        // Generate device ID from MAC
        uint8_t mac[6];
        WiFi.macAddress(mac);
        snprintf(deviceConfig.device_id, sizeof(deviceConfig.device_id),
                 "ESP32_%02X%02X%02X%02X%02X%02X",
                 mac[0], mac[1], mac[2], mac[3], mac[4], mac[5]);
        
        strcpy(deviceConfig.device_name, "ESP32 IoT Device");
        
        // Generate device keys
        generateDeviceKeys();
        
        // Default network settings (should be configured via provisioning)
        strcpy(deviceConfig.wifi_ssid, "YOUR_WIFI_SSID");
        strcpy(deviceConfig.wifi_password, "YOUR_WIFI_PASSWORD");
        strcpy(deviceConfig.edge_server_host, EDGE_SERVER_HOST);
        deviceConfig.edge_server_port = EDGE_SERVER_MQTT_PORT;
        deviceConfig.use_tls = true;
        deviceConfig.is_registered = false;
        
        // Save initial configuration
        saveConfiguration();
        preferences.putBool("initialized", true);
    } else {
        // Load existing configuration
        preferences.getBytes("device_id", deviceConfig.device_id, 33);
        preferences.getBytes("device_name", deviceConfig.device_name, 65);
        preferences.getBytes("wifi_ssid", deviceConfig.wifi_ssid, 33);
        preferences.getBytes("wifi_pass", deviceConfig.wifi_password, 65);
        preferences.getBytes("edge_host", deviceConfig.edge_server_host, 129);
        deviceConfig.edge_server_port = preferences.getUShort("edge_port", EDGE_SERVER_MQTT_PORT);
        preferences.getBytes("priv_key", deviceConfig.device_private_key, 32);
        preferences.getBytes("edge_pub", deviceConfig.edge_public_key, 32);
        deviceConfig.use_tls = preferences.getBool("use_tls", true);
        deviceConfig.is_registered = preferences.getBool("registered", false);
    }
    
    DEBUG_PRINTF("Device ID: %s\n", deviceConfig.device_id);
    DEBUG_PRINTF("Registered: %s\n", deviceConfig.is_registered ? "Yes" : "No");
}

void saveConfiguration() {
    preferences.putBytes("device_id", deviceConfig.device_id, 33);
    preferences.putBytes("device_name", deviceConfig.device_name, 65);
    preferences.putBytes("wifi_ssid", deviceConfig.wifi_ssid, 33);
    preferences.putBytes("wifi_pass", deviceConfig.wifi_password, 65);
    preferences.putBytes("edge_host", deviceConfig.edge_server_host, 129);
    preferences.putUShort("edge_port", deviceConfig.edge_server_port);
    preferences.putBytes("priv_key", deviceConfig.device_private_key, 32);
    preferences.putBytes("edge_pub", deviceConfig.edge_public_key, 32);
    preferences.putBool("use_tls", deviceConfig.use_tls);
    preferences.putBool("registered", deviceConfig.is_registered);
    
    DEBUG_PRINTLN("Configuration saved");
}

void generateDeviceKeys() {
    // Generate random private key
    esp_fill_random(deviceConfig.device_private_key, 32);
    
    // In production, derive public key from private key using Ed25519
    // For now, use a placeholder
    memset(deviceConfig.edge_public_key, 0, 32);
    
    DEBUG_PRINTLN("Device keys generated");
}
