/*
 * ChaCha20-Poly1305 AEAD Implementation for ESP32
 * Based on RFC 8439
 * 
 * Optimized for resource-constrained IoT devices
 */

#ifndef CHACHA20_POLY1305_H
#define CHACHA20_POLY1305_H

#include <stdint.h>
#include <stddef.h>
#include <stdbool.h>

#ifdef __cplusplus
extern "C" {
#endif

// ============================================================================
// CONSTANTS
// ============================================================================

#define CHACHA20_KEY_SIZE       32
#define CHACHA20_NONCE_SIZE     12
#define CHACHA20_BLOCK_SIZE     64
#define POLY1305_TAG_SIZE       16

// ============================================================================
// STRUCTURES
// ============================================================================

typedef struct {
    uint32_t state[16];
    uint8_t keystream[CHACHA20_BLOCK_SIZE];
    size_t keystream_pos;
} ChaCha20Context;

typedef struct {
    uint32_t r[5];      // Clamped key part
    uint32_t h[5];      // Accumulator
    uint32_t pad[4];    // Pad from key
    size_t leftover;
    uint8_t buffer[16];
} Poly1305Context;

typedef struct {
    ChaCha20Context chacha;
    Poly1305Context poly;
    size_t aad_len;
    size_t ciphertext_len;
    bool encrypt;
} ChaCha20Poly1305Context;

// ============================================================================
// ChaCha20 FUNCTIONS
// ============================================================================

/**
 * Initialize ChaCha20 context
 * @param ctx Context to initialize
 * @param key 256-bit key
 * @param nonce 96-bit nonce
 * @param counter Initial block counter (usually 0 or 1)
 */
void chacha20_init(ChaCha20Context *ctx, 
                   const uint8_t key[CHACHA20_KEY_SIZE],
                   const uint8_t nonce[CHACHA20_NONCE_SIZE],
                   uint32_t counter);

/**
 * Generate keystream and XOR with input
 * @param ctx Initialized context
 * @param output Output buffer
 * @param input Input buffer
 * @param len Length of data
 */
void chacha20_encrypt(ChaCha20Context *ctx,
                      uint8_t *output,
                      const uint8_t *input,
                      size_t len);

/**
 * Generate keystream bytes
 * @param ctx Initialized context
 * @param output Output buffer for keystream
 * @param len Number of bytes to generate
 */
void chacha20_keystream(ChaCha20Context *ctx,
                        uint8_t *output,
                        size_t len);

// ============================================================================
// Poly1305 FUNCTIONS
// ============================================================================

/**
 * Initialize Poly1305 context
 * @param ctx Context to initialize
 * @param key 256-bit one-time key
 */
void poly1305_init(Poly1305Context *ctx,
                   const uint8_t key[32]);

/**
 * Process data blocks
 * @param ctx Initialized context
 * @param data Input data
 * @param len Length of data
 */
void poly1305_update(Poly1305Context *ctx,
                     const uint8_t *data,
                     size_t len);

/**
 * Compute final tag
 * @param ctx Initialized context
 * @param tag Output 128-bit tag
 */
void poly1305_final(Poly1305Context *ctx,
                    uint8_t tag[POLY1305_TAG_SIZE]);

/**
 * One-shot Poly1305 MAC
 * @param tag Output 128-bit tag
 * @param key 256-bit one-time key
 * @param data Input data
 * @param len Length of data
 */
void poly1305_auth(uint8_t tag[POLY1305_TAG_SIZE],
                   const uint8_t key[32],
                   const uint8_t *data,
                   size_t len);

// ============================================================================
// ChaCha20-Poly1305 AEAD FUNCTIONS
// ============================================================================

/**
 * Initialize AEAD context for encryption
 * @param ctx Context to initialize
 * @param key 256-bit key
 * @param nonce 96-bit nonce
 */
void chacha20_poly1305_init_encrypt(ChaCha20Poly1305Context *ctx,
                                     const uint8_t key[CHACHA20_KEY_SIZE],
                                     const uint8_t nonce[CHACHA20_NONCE_SIZE]);

/**
 * Initialize AEAD context for decryption
 * @param ctx Context to initialize
 * @param key 256-bit key
 * @param nonce 96-bit nonce
 */
void chacha20_poly1305_init_decrypt(ChaCha20Poly1305Context *ctx,
                                     const uint8_t key[CHACHA20_KEY_SIZE],
                                     const uint8_t nonce[CHACHA20_NONCE_SIZE]);

/**
 * Process additional authenticated data (AAD)
 * Must be called before processing plaintext/ciphertext
 * @param ctx Initialized context
 * @param aad Additional authenticated data
 * @param len Length of AAD
 */
void chacha20_poly1305_aad(ChaCha20Poly1305Context *ctx,
                           const uint8_t *aad,
                           size_t len);

/**
 * Encrypt data
 * @param ctx Initialized context (for encryption)
 * @param ciphertext Output ciphertext
 * @param plaintext Input plaintext
 * @param len Length of plaintext
 */
void chacha20_poly1305_encrypt_update(ChaCha20Poly1305Context *ctx,
                                       uint8_t *ciphertext,
                                       const uint8_t *plaintext,
                                       size_t len);

/**
 * Decrypt data
 * @param ctx Initialized context (for decryption)
 * @param plaintext Output plaintext
 * @param ciphertext Input ciphertext
 * @param len Length of ciphertext
 */
void chacha20_poly1305_decrypt_update(ChaCha20Poly1305Context *ctx,
                                       uint8_t *plaintext,
                                       const uint8_t *ciphertext,
                                       size_t len);

/**
 * Finalize encryption and generate tag
 * @param ctx Initialized context
 * @param tag Output 128-bit authentication tag
 */
void chacha20_poly1305_encrypt_final(ChaCha20Poly1305Context *ctx,
                                      uint8_t tag[POLY1305_TAG_SIZE]);

/**
 * Finalize decryption and verify tag
 * @param ctx Initialized context
 * @param tag Expected 128-bit authentication tag
 * @return true if tag is valid, false otherwise
 */
bool chacha20_poly1305_decrypt_final(ChaCha20Poly1305Context *ctx,
                                      const uint8_t tag[POLY1305_TAG_SIZE]);

// ============================================================================
// HIGH-LEVEL ONE-SHOT FUNCTIONS
// ============================================================================

/**
 * One-shot AEAD encryption
 * @param ciphertext Output buffer (must be plaintext_len + 16 bytes)
 * @param tag Output 128-bit tag
 * @param key 256-bit key
 * @param nonce 96-bit nonce
 * @param plaintext Input plaintext
 * @param plaintext_len Length of plaintext
 * @param aad Additional authenticated data
 * @param aad_len Length of AAD
 */
void chacha20_poly1305_encrypt(uint8_t *ciphertext,
                                uint8_t tag[POLY1305_TAG_SIZE],
                                const uint8_t key[CHACHA20_KEY_SIZE],
                                const uint8_t nonce[CHACHA20_NONCE_SIZE],
                                const uint8_t *plaintext,
                                size_t plaintext_len,
                                const uint8_t *aad,
                                size_t aad_len);

/**
 * One-shot AEAD decryption
 * @param plaintext Output buffer (must be ciphertext_len bytes)
 * @param key 256-bit key
 * @param nonce 96-bit nonce
 * @param ciphertext Input ciphertext
 * @param ciphertext_len Length of ciphertext
 * @param tag 128-bit authentication tag
 * @param aad Additional authenticated data
 * @param aad_len Length of AAD
 * @return true if decryption and authentication succeeded
 */
bool chacha20_poly1305_decrypt(uint8_t *plaintext,
                                const uint8_t key[CHACHA20_KEY_SIZE],
                                const uint8_t nonce[CHACHA20_NONCE_SIZE],
                                const uint8_t *ciphertext,
                                size_t ciphertext_len,
                                const uint8_t tag[POLY1305_TAG_SIZE],
                                const uint8_t *aad,
                                size_t aad_len);

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Secure memory comparison (constant-time)
 * @param a First buffer
 * @param b Second buffer
 * @param len Length to compare
 * @return 0 if equal, non-zero otherwise
 */
int crypto_verify(const uint8_t *a, const uint8_t *b, size_t len);

/**
 * Secure memory zero
 * @param ptr Memory to zero
 * @param len Length to zero
 */
void crypto_wipe(void *ptr, size_t len);

#ifdef __cplusplus
}
#endif

#endif // CHACHA20_POLY1305_H
