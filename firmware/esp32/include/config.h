/*
 * IoT Edge Device Firmware - ESP32
 * Implements ChaCha20-Poly1305 encryption and 3-phase authentication protocol
 * 
 * Hardware: ESP32-WROOM-32
 * Framework: Arduino/ESP-IDF
 */

#ifndef IOT_EDGE_CONFIG_H
#define IOT_EDGE_CONFIG_H

#include <stdint.h>
#include <stdbool.h>

// ============================================================================
// DEVICE CONFIGURATION
// ============================================================================

// Device identification
#define DEVICE_ID_LENGTH        32
#define DEVICE_NAME_MAX_LENGTH  64
#define FIRMWARE_VERSION        "1.0.0"

// Network configuration
#define WIFI_SSID_MAX_LENGTH    32
#define WIFI_PASS_MAX_LENGTH    64
#define MQTT_BROKER_MAX_LENGTH  128
#define MQTT_PORT_DEFAULT       8883  // TLS
#define COAP_PORT_DEFAULT       5684  // DTLS

// Edge server configuration
#define EDGE_SERVER_HOST        "edge.iot-verify.local"
#define EDGE_SERVER_MQTT_PORT   8883
#define EDGE_SERVER_COAP_PORT   5684
#define EDGE_SERVER_HTTP_PORT   443

// ============================================================================
// CRYPTOGRAPHIC CONSTANTS
// ============================================================================

#define CHACHA20_KEY_SIZE       32
#define CHACHA20_NONCE_SIZE     12
#define CHACHA20_BLOCK_SIZE     64
#define POLY1305_TAG_SIZE       16
#define POLY1305_KEY_SIZE       32

// Session key parameters
#define SESSION_KEY_SIZE        32
#define SESSION_KEY_LIFETIME    3600000  // 1 hour in milliseconds
#define NONCE_SIZE              16

// ============================================================================
// PROTOCOL CONSTANTS
// ============================================================================

// Authentication phases
typedef enum {
    AUTH_PHASE_IDLE = 0,
    AUTH_PHASE_REGISTRATION,
    AUTH_PHASE_AUTHENTICATION,
    AUTH_PHASE_SESSION_ESTABLISHMENT,
    AUTH_PHASE_AUTHENTICATED
} AuthPhase;

// Message types
typedef enum {
    MSG_TYPE_REGISTER_REQUEST = 0x01,
    MSG_TYPE_REGISTER_RESPONSE = 0x02,
    MSG_TYPE_AUTH_CHALLENGE = 0x03,
    MSG_TYPE_AUTH_RESPONSE = 0x04,
    MSG_TYPE_SESSION_REQUEST = 0x05,
    MSG_TYPE_SESSION_RESPONSE = 0x06,
    MSG_TYPE_DATA = 0x10,
    MSG_TYPE_COMMAND = 0x11,
    MSG_TYPE_ACK = 0x12,
    MSG_TYPE_ERROR = 0xFF
} MessageType;

// Error codes
typedef enum {
    ERR_OK = 0,
    ERR_INVALID_PARAM,
    ERR_CRYPTO_FAILED,
    ERR_AUTH_FAILED,
    ERR_NETWORK_ERROR,
    ERR_TIMEOUT,
    ERR_SESSION_EXPIRED,
    ERR_ACCESS_DENIED,
    ERR_UNKNOWN
} ErrorCode;

// ============================================================================
// DATA STRUCTURES
// ============================================================================

// Device configuration stored in NVS
typedef struct {
    char device_id[DEVICE_ID_LENGTH + 1];
    char device_name[DEVICE_NAME_MAX_LENGTH + 1];
    char wifi_ssid[WIFI_SSID_MAX_LENGTH + 1];
    char wifi_password[WIFI_PASS_MAX_LENGTH + 1];
    char edge_server_host[MQTT_BROKER_MAX_LENGTH + 1];
    uint16_t edge_server_port;
    uint8_t device_private_key[CHACHA20_KEY_SIZE];
    uint8_t edge_public_key[CHACHA20_KEY_SIZE];
    bool is_registered;
    bool use_tls;
} DeviceConfig;

// Session state
typedef struct {
    uint8_t session_key[SESSION_KEY_SIZE];
    uint8_t nonce[NONCE_SIZE];
    uint32_t nonce_counter;
    uint64_t created_at;
    uint64_t expires_at;
    bool is_valid;
} SessionState;

// Authentication state
typedef struct {
    AuthPhase phase;
    uint8_t challenge[32];
    uint8_t response[32];
    uint64_t started_at;
    uint8_t retry_count;
} AuthState;

// Sensor data packet
typedef struct {
    char sensor_id[16];
    float value;
    char unit[8];
    uint64_t timestamp;
    uint8_t quality;
} SensorData;

// Protocol message header
typedef struct __attribute__((packed)) {
    uint8_t version;        // Protocol version
    uint8_t type;           // Message type
    uint16_t length;        // Payload length
    uint32_t sequence;      // Sequence number
    uint8_t nonce[12];      // Encryption nonce
} MessageHeader;

// ============================================================================
// BUFFER SIZES
// ============================================================================

#define MSG_BUFFER_SIZE         512
#define SENSOR_DATA_QUEUE_SIZE  10
#define TX_BUFFER_SIZE          1024
#define RX_BUFFER_SIZE          1024

// ============================================================================
// TIMING CONSTANTS
// ============================================================================

#define HEARTBEAT_INTERVAL_MS       30000   // 30 seconds
#define RECONNECT_INTERVAL_MS       5000    // 5 seconds
#define AUTH_TIMEOUT_MS             10000   // 10 seconds
#define SENSOR_READ_INTERVAL_MS     1000    // 1 second
#define DATA_SEND_INTERVAL_MS       5000    // 5 seconds

// ============================================================================
// DEBUG CONFIGURATION
// ============================================================================

#define DEBUG_ENABLED           1
#define DEBUG_SERIAL_BAUD       115200

#if DEBUG_ENABLED
    #define DEBUG_PRINT(x)      Serial.print(x)
    #define DEBUG_PRINTLN(x)    Serial.println(x)
    #define DEBUG_PRINTF(...)   Serial.printf(__VA_ARGS__)
#else
    #define DEBUG_PRINT(x)
    #define DEBUG_PRINTLN(x)
    #define DEBUG_PRINTF(...)
#endif

#endif // IOT_EDGE_CONFIG_H
