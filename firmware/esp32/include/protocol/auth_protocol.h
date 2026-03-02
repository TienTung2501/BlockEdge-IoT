/*
 * Authentication Protocol Handler for ESP32 IoT Device
 * Implements 3-phase authentication with Edge Server
 */

#ifndef AUTH_PROTOCOL_H
#define AUTH_PROTOCOL_H

#include <stdint.h>
#include <stdbool.h>
#include "config.h"

#ifdef __cplusplus
extern "C" {
#endif

// ============================================================================
// AUTHENTICATION PROTOCOL STRUCTURES
// ============================================================================

// Registration request (Phase 1)
typedef struct __attribute__((packed)) {
    uint8_t device_id[32];          // Device unique identifier
    uint8_t public_key[32];         // Device public key
    uint8_t attributes[64];         // Device attributes for HoBAC
    uint64_t timestamp;             // Request timestamp
    uint8_t signature[64];          // Ed25519 signature
} RegistrationRequest;

// Registration response
typedef struct __attribute__((packed)) {
    uint8_t status;                 // 0 = success, non-zero = error
    uint8_t device_token[32];       // Assigned device token
    uint8_t edge_public_key[32];    // Edge server public key
    uint64_t expiry;                // Token expiry timestamp
    uint8_t signature[64];          // Edge server signature
} RegistrationResponse;

// Authentication challenge (Phase 2)
typedef struct __attribute__((packed)) {
    uint8_t nonce1[16];             // Device nonce
    uint8_t device_id_hash[32];     // H(device_id, nonce1)
    uint64_t timestamp;
} AuthChallengeRequest;

typedef struct __attribute__((packed)) {
    uint8_t nonce1[16];             // Echo device nonce
    uint8_t nonce2[16];             // Server nonce
    uint8_t server_proof[32];       // H(K, nonce2, nonce1, device_id)
    uint64_t timestamp;
    uint8_t signature[64];
} AuthChallengeResponse;

// Authentication verification
typedef struct __attribute__((packed)) {
    uint8_t nonce2[16];             // Echo server nonce
    uint8_t device_proof[32];       // H(K, nonce1, nonce2, server_id)
    uint64_t timestamp;
    uint8_t signature[64];
} AuthVerifyRequest;

typedef struct __attribute__((packed)) {
    uint8_t status;                 // Authentication status
    uint8_t session_id[16];         // Session identifier
    uint8_t auth_token[32];         // Temporary auth token
    uint64_t expires_at;
} AuthVerifyResponse;

// Session key establishment (Phase 3)
typedef struct __attribute__((packed)) {
    uint8_t session_id[16];         // Session from auth
    uint8_t key_commitment[32];     // Commitment to session key
    uint8_t ephemeral_public[32];   // Ephemeral public key
    uint64_t timestamp;
    uint8_t signature[64];
} SessionKeyRequest;

typedef struct __attribute__((packed)) {
    uint8_t status;
    uint8_t session_id[16];
    uint8_t server_ephemeral[32];   // Server ephemeral public key
    uint8_t key_confirmation[32];   // Key confirmation
    uint64_t session_expiry;
    uint8_t encrypted_metadata[64]; // Encrypted session metadata
    uint8_t signature[64];
} SessionKeyResponse;

// ============================================================================
// AUTHENTICATION MANAGER
// ============================================================================

typedef struct {
    // Current state
    AuthPhase phase;
    uint8_t retry_count;
    uint64_t phase_started_at;
    
    // Device credentials
    uint8_t device_id[32];
    uint8_t device_private_key[32];
    uint8_t device_public_key[32];
    uint8_t device_token[32];
    
    // Server credentials
    uint8_t edge_server_id[32];
    uint8_t edge_public_key[32];
    
    // Shared secret (pre-shared key K)
    uint8_t psk[32];
    
    // Authentication session
    uint8_t nonce1[16];             // Our nonce
    uint8_t nonce2[16];             // Server nonce
    uint8_t session_id[16];
    uint8_t auth_token[32];
    
    // Session key material
    uint8_t ephemeral_private[32];
    uint8_t ephemeral_public[32];
    uint8_t session_key[32];
    uint64_t session_expiry;
    
    // Callbacks
    void (*on_registered)(bool success);
    void (*on_authenticated)(bool success);
    void (*on_session_established)(const uint8_t *session_key);
    void (*on_error)(ErrorCode error, const char *message);
    
} AuthManager;

// ============================================================================
// AUTHENTICATION FUNCTIONS
// ============================================================================

/**
 * Initialize authentication manager
 */
void auth_init(AuthManager *auth);

/**
 * Set device credentials
 */
void auth_set_credentials(AuthManager *auth,
                          const uint8_t device_id[32],
                          const uint8_t private_key[32],
                          const uint8_t psk[32]);

/**
 * Set edge server info
 */
void auth_set_edge_server(AuthManager *auth,
                          const uint8_t server_id[32],
                          const uint8_t public_key[32]);

/**
 * Start registration (Phase 1)
 * Returns registration request to send
 */
ErrorCode auth_start_registration(AuthManager *auth,
                                   RegistrationRequest *request);

/**
 * Process registration response
 */
ErrorCode auth_process_registration(AuthManager *auth,
                                     const RegistrationResponse *response);

/**
 * Start authentication (Phase 2)
 * Returns challenge request to send
 */
ErrorCode auth_start_authentication(AuthManager *auth,
                                     AuthChallengeRequest *request);

/**
 * Process authentication challenge response
 * Returns verification request to send
 */
ErrorCode auth_process_challenge(AuthManager *auth,
                                  const AuthChallengeResponse *response,
                                  AuthVerifyRequest *verify_request);

/**
 * Process authentication verification response
 */
ErrorCode auth_process_verification(AuthManager *auth,
                                     const AuthVerifyResponse *response);

/**
 * Start session key establishment (Phase 3)
 * Returns session key request to send
 */
ErrorCode auth_start_session(AuthManager *auth,
                              SessionKeyRequest *request);

/**
 * Process session key response
 * Derives final session key
 */
ErrorCode auth_process_session(AuthManager *auth,
                                const SessionKeyResponse *response);

/**
 * Check if currently authenticated
 */
bool auth_is_authenticated(const AuthManager *auth);

/**
 * Check if session is valid
 */
bool auth_is_session_valid(const AuthManager *auth);

/**
 * Get current session key
 */
ErrorCode auth_get_session_key(const AuthManager *auth, uint8_t key[32]);

/**
 * Get session expiry time
 */
uint64_t auth_get_session_expiry(const AuthManager *auth);

/**
 * Invalidate current session
 */
void auth_invalidate_session(AuthManager *auth);

/**
 * Reset authentication state
 */
void auth_reset(AuthManager *auth);

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Generate cryptographically secure random bytes
 */
void auth_random_bytes(uint8_t *buffer, size_t len);

/**
 * Compute HMAC-SHA256
 */
void auth_hmac_sha256(uint8_t output[32],
                       const uint8_t *key, size_t key_len,
                       const uint8_t *data, size_t data_len);

/**
 * Derive key using HKDF
 */
void auth_hkdf(uint8_t *output, size_t output_len,
               const uint8_t *ikm, size_t ikm_len,
               const uint8_t *salt, size_t salt_len,
               const uint8_t *info, size_t info_len);

/**
 * Get current timestamp (milliseconds since epoch)
 */
uint64_t auth_get_timestamp(void);

#ifdef __cplusplus
}
#endif

#endif // AUTH_PROTOCOL_H
