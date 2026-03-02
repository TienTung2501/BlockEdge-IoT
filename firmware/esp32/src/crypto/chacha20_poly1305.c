/*
 * ChaCha20-Poly1305 AEAD Implementation for ESP32
 * Based on RFC 8439
 */

#include "crypto/chacha20_poly1305.h"
#include <string.h>

// ============================================================================
// INTERNAL MACROS
// ============================================================================

#define ROTL32(x, n) (((x) << (n)) | ((x) >> (32 - (n))))

#define QUARTERROUND(a, b, c, d) \
    a += b; d ^= a; d = ROTL32(d, 16); \
    c += d; b ^= c; b = ROTL32(b, 12); \
    a += b; d ^= a; d = ROTL32(d, 8);  \
    c += d; b ^= c; b = ROTL32(b, 7);

#define U8TO32_LE(p) \
    (((uint32_t)(p)[0])       | ((uint32_t)(p)[1] << 8) | \
     ((uint32_t)(p)[2] << 16) | ((uint32_t)(p)[3] << 24))

#define U32TO8_LE(p, v) \
    (p)[0] = (uint8_t)(v);      (p)[1] = (uint8_t)((v) >> 8); \
    (p)[2] = (uint8_t)((v) >> 16); (p)[3] = (uint8_t)((v) >> 24);

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

int crypto_verify(const uint8_t *a, const uint8_t *b, size_t len) {
    volatile uint8_t result = 0;
    for (size_t i = 0; i < len; i++) {
        result |= a[i] ^ b[i];
    }
    return result;
}

void crypto_wipe(void *ptr, size_t len) {
    volatile uint8_t *p = (volatile uint8_t *)ptr;
    while (len--) {
        *p++ = 0;
    }
}

// ============================================================================
// ChaCha20 IMPLEMENTATION
// ============================================================================

static const char CHACHA20_CONSTANTS[] = "expand 32-byte k";

static void chacha20_block(ChaCha20Context *ctx) {
    uint32_t x[16];
    
    // Copy state
    memcpy(x, ctx->state, sizeof(x));
    
    // 20 rounds (10 double rounds)
    for (int i = 0; i < 10; i++) {
        // Column rounds
        QUARTERROUND(x[0], x[4], x[8],  x[12]);
        QUARTERROUND(x[1], x[5], x[9],  x[13]);
        QUARTERROUND(x[2], x[6], x[10], x[14]);
        QUARTERROUND(x[3], x[7], x[11], x[15]);
        // Diagonal rounds
        QUARTERROUND(x[0], x[5], x[10], x[15]);
        QUARTERROUND(x[1], x[6], x[11], x[12]);
        QUARTERROUND(x[2], x[7], x[8],  x[13]);
        QUARTERROUND(x[3], x[4], x[9],  x[14]);
    }
    
    // Add original state
    for (int i = 0; i < 16; i++) {
        x[i] += ctx->state[i];
    }
    
    // Serialize to keystream
    for (int i = 0; i < 16; i++) {
        U32TO8_LE(ctx->keystream + i * 4, x[i]);
    }
    
    // Increment counter
    ctx->state[12]++;
    if (ctx->state[12] == 0) {
        ctx->state[13]++;
    }
    
    ctx->keystream_pos = 0;
}

void chacha20_init(ChaCha20Context *ctx,
                   const uint8_t key[CHACHA20_KEY_SIZE],
                   const uint8_t nonce[CHACHA20_NONCE_SIZE],
                   uint32_t counter) {
    // Constants
    ctx->state[0] = U8TO32_LE((const uint8_t *)CHACHA20_CONSTANTS);
    ctx->state[1] = U8TO32_LE((const uint8_t *)CHACHA20_CONSTANTS + 4);
    ctx->state[2] = U8TO32_LE((const uint8_t *)CHACHA20_CONSTANTS + 8);
    ctx->state[3] = U8TO32_LE((const uint8_t *)CHACHA20_CONSTANTS + 12);
    
    // Key
    for (int i = 0; i < 8; i++) {
        ctx->state[4 + i] = U8TO32_LE(key + i * 4);
    }
    
    // Counter
    ctx->state[12] = counter;
    
    // Nonce
    ctx->state[13] = U8TO32_LE(nonce);
    ctx->state[14] = U8TO32_LE(nonce + 4);
    ctx->state[15] = U8TO32_LE(nonce + 8);
    
    ctx->keystream_pos = CHACHA20_BLOCK_SIZE; // Force block generation
}

void chacha20_encrypt(ChaCha20Context *ctx,
                      uint8_t *output,
                      const uint8_t *input,
                      size_t len) {
    for (size_t i = 0; i < len; i++) {
        if (ctx->keystream_pos >= CHACHA20_BLOCK_SIZE) {
            chacha20_block(ctx);
        }
        output[i] = input[i] ^ ctx->keystream[ctx->keystream_pos++];
    }
}

void chacha20_keystream(ChaCha20Context *ctx,
                        uint8_t *output,
                        size_t len) {
    for (size_t i = 0; i < len; i++) {
        if (ctx->keystream_pos >= CHACHA20_BLOCK_SIZE) {
            chacha20_block(ctx);
        }
        output[i] = ctx->keystream[ctx->keystream_pos++];
    }
}

// ============================================================================
// Poly1305 IMPLEMENTATION
// ============================================================================

void poly1305_init(Poly1305Context *ctx, const uint8_t key[32]) {
    // r = key[0..15] with clamping
    uint32_t t0 = U8TO32_LE(key);
    uint32_t t1 = U8TO32_LE(key + 4);
    uint32_t t2 = U8TO32_LE(key + 8);
    uint32_t t3 = U8TO32_LE(key + 12);
    
    // Clamp r
    ctx->r[0] = t0 & 0x0fffffff;
    ctx->r[1] = ((t0 >> 28) | (t1 << 4)) & 0x0ffffffc;
    ctx->r[2] = ((t1 >> 24) | (t2 << 8)) & 0x0ffffffc;
    ctx->r[3] = ((t2 >> 20) | (t3 << 12)) & 0x0ffffffc;
    ctx->r[4] = (t3 >> 16) & 0x00fffff;
    
    // h = 0
    ctx->h[0] = 0;
    ctx->h[1] = 0;
    ctx->h[2] = 0;
    ctx->h[3] = 0;
    ctx->h[4] = 0;
    
    // pad = key[16..31]
    ctx->pad[0] = U8TO32_LE(key + 16);
    ctx->pad[1] = U8TO32_LE(key + 20);
    ctx->pad[2] = U8TO32_LE(key + 24);
    ctx->pad[3] = U8TO32_LE(key + 28);
    
    ctx->leftover = 0;
}

static void poly1305_blocks(Poly1305Context *ctx, const uint8_t *m, size_t bytes, uint32_t hibit) {
    uint32_t r0 = ctx->r[0], r1 = ctx->r[1], r2 = ctx->r[2], r3 = ctx->r[3], r4 = ctx->r[4];
    uint32_t s1 = r1 * 5, s2 = r2 * 5, s3 = r3 * 5, s4 = r4 * 5;
    uint32_t h0 = ctx->h[0], h1 = ctx->h[1], h2 = ctx->h[2], h3 = ctx->h[3], h4 = ctx->h[4];
    
    while (bytes >= 16) {
        // h += m[i]
        uint32_t t0 = U8TO32_LE(m);
        uint32_t t1 = U8TO32_LE(m + 4);
        uint32_t t2 = U8TO32_LE(m + 8);
        uint32_t t3 = U8TO32_LE(m + 12);
        
        h0 += t0 & 0x3ffffff;
        h1 += ((t0 >> 26) | (t1 << 6)) & 0x3ffffff;
        h2 += ((t1 >> 20) | (t2 << 12)) & 0x3ffffff;
        h3 += ((t2 >> 14) | (t3 << 18)) & 0x3ffffff;
        h4 += (t3 >> 8) | (hibit << 24);
        
        // h *= r
        uint64_t d0 = (uint64_t)h0*r0 + (uint64_t)h1*s4 + (uint64_t)h2*s3 + (uint64_t)h3*s2 + (uint64_t)h4*s1;
        uint64_t d1 = (uint64_t)h0*r1 + (uint64_t)h1*r0 + (uint64_t)h2*s4 + (uint64_t)h3*s3 + (uint64_t)h4*s2;
        uint64_t d2 = (uint64_t)h0*r2 + (uint64_t)h1*r1 + (uint64_t)h2*r0 + (uint64_t)h3*s4 + (uint64_t)h4*s3;
        uint64_t d3 = (uint64_t)h0*r3 + (uint64_t)h1*r2 + (uint64_t)h2*r1 + (uint64_t)h3*r0 + (uint64_t)h4*s4;
        uint64_t d4 = (uint64_t)h0*r4 + (uint64_t)h1*r3 + (uint64_t)h2*r2 + (uint64_t)h3*r1 + (uint64_t)h4*r0;
        
        // Partial reduction
        uint32_t c;
        c = (uint32_t)(d0 >> 26); h0 = (uint32_t)d0 & 0x3ffffff;
        d1 += c; c = (uint32_t)(d1 >> 26); h1 = (uint32_t)d1 & 0x3ffffff;
        d2 += c; c = (uint32_t)(d2 >> 26); h2 = (uint32_t)d2 & 0x3ffffff;
        d3 += c; c = (uint32_t)(d3 >> 26); h3 = (uint32_t)d3 & 0x3ffffff;
        d4 += c; c = (uint32_t)(d4 >> 26); h4 = (uint32_t)d4 & 0x3ffffff;
        h0 += c * 5; c = h0 >> 26; h0 &= 0x3ffffff;
        h1 += c;
        
        m += 16;
        bytes -= 16;
    }
    
    ctx->h[0] = h0;
    ctx->h[1] = h1;
    ctx->h[2] = h2;
    ctx->h[3] = h3;
    ctx->h[4] = h4;
}

void poly1305_update(Poly1305Context *ctx, const uint8_t *m, size_t bytes) {
    // Handle leftover
    if (ctx->leftover) {
        size_t want = 16 - ctx->leftover;
        if (want > bytes) want = bytes;
        memcpy(ctx->buffer + ctx->leftover, m, want);
        bytes -= want;
        m += want;
        ctx->leftover += want;
        if (ctx->leftover < 16) return;
        poly1305_blocks(ctx, ctx->buffer, 16, 1);
        ctx->leftover = 0;
    }
    
    // Process full blocks
    if (bytes >= 16) {
        size_t full_blocks = bytes & ~15;
        poly1305_blocks(ctx, m, full_blocks, 1);
        m += full_blocks;
        bytes -= full_blocks;
    }
    
    // Store leftover
    if (bytes) {
        memcpy(ctx->buffer, m, bytes);
        ctx->leftover = bytes;
    }
}

void poly1305_final(Poly1305Context *ctx, uint8_t tag[16]) {
    // Process remaining bytes
    if (ctx->leftover) {
        size_t i = ctx->leftover;
        ctx->buffer[i++] = 1;
        while (i < 16) ctx->buffer[i++] = 0;
        poly1305_blocks(ctx, ctx->buffer, 16, 0);
    }
    
    // Fully carry h
    uint32_t h0 = ctx->h[0], h1 = ctx->h[1], h2 = ctx->h[2], h3 = ctx->h[3], h4 = ctx->h[4];
    uint32_t c;
    
    c = h1 >> 26; h1 &= 0x3ffffff;
    h2 += c; c = h2 >> 26; h2 &= 0x3ffffff;
    h3 += c; c = h3 >> 26; h3 &= 0x3ffffff;
    h4 += c; c = h4 >> 26; h4 &= 0x3ffffff;
    h0 += c * 5; c = h0 >> 26; h0 &= 0x3ffffff;
    h1 += c;
    
    // Compute h + -p
    uint32_t g0 = h0 + 5; c = g0 >> 26; g0 &= 0x3ffffff;
    uint32_t g1 = h1 + c; c = g1 >> 26; g1 &= 0x3ffffff;
    uint32_t g2 = h2 + c; c = g2 >> 26; g2 &= 0x3ffffff;
    uint32_t g3 = h3 + c; c = g3 >> 26; g3 &= 0x3ffffff;
    uint32_t g4 = h4 + c - (1 << 26);
    
    // Select h if h < p, or h + -p if h >= p
    uint32_t mask = (g4 >> 31) - 1;
    g0 &= mask; g1 &= mask; g2 &= mask; g3 &= mask; g4 &= mask;
    mask = ~mask;
    h0 = (h0 & mask) | g0;
    h1 = (h1 & mask) | g1;
    h2 = (h2 & mask) | g2;
    h3 = (h3 & mask) | g3;
    h4 = (h4 & mask) | g4;
    
    // h = h % (2^128)
    h0 = (h0) | (h1 << 26);
    h1 = (h1 >> 6) | (h2 << 20);
    h2 = (h2 >> 12) | (h3 << 14);
    h3 = (h3 >> 18) | (h4 << 8);
    
    // h = (h + pad)
    uint64_t f;
    f = (uint64_t)h0 + ctx->pad[0]; h0 = (uint32_t)f;
    f = (uint64_t)h1 + ctx->pad[1] + (f >> 32); h1 = (uint32_t)f;
    f = (uint64_t)h2 + ctx->pad[2] + (f >> 32); h2 = (uint32_t)f;
    f = (uint64_t)h3 + ctx->pad[3] + (f >> 32); h3 = (uint32_t)f;
    
    U32TO8_LE(tag, h0);
    U32TO8_LE(tag + 4, h1);
    U32TO8_LE(tag + 8, h2);
    U32TO8_LE(tag + 12, h3);
    
    // Wipe sensitive data
    crypto_wipe(ctx, sizeof(*ctx));
}

void poly1305_auth(uint8_t tag[16], const uint8_t key[32],
                   const uint8_t *m, size_t bytes) {
    Poly1305Context ctx;
    poly1305_init(&ctx, key);
    poly1305_update(&ctx, m, bytes);
    poly1305_final(&ctx, tag);
}

// ============================================================================
// ChaCha20-Poly1305 AEAD IMPLEMENTATION
// ============================================================================

static void pad16(Poly1305Context *ctx, size_t len) {
    static const uint8_t zeros[16] = {0};
    size_t pad_len = (16 - (len & 15)) & 15;
    if (pad_len) {
        poly1305_update(ctx, zeros, pad_len);
    }
}

void chacha20_poly1305_init_encrypt(ChaCha20Poly1305Context *ctx,
                                     const uint8_t key[32],
                                     const uint8_t nonce[12]) {
    // Generate Poly1305 key (first 32 bytes of keystream)
    uint8_t poly_key[64];
    ChaCha20Context chacha_tmp;
    chacha20_init(&chacha_tmp, key, nonce, 0);
    chacha20_keystream(&chacha_tmp, poly_key, 64);
    
    // Initialize Poly1305 with first 32 bytes
    poly1305_init(&ctx->poly, poly_key);
    crypto_wipe(poly_key, sizeof(poly_key));
    
    // Initialize ChaCha20 for encryption (counter = 1)
    chacha20_init(&ctx->chacha, key, nonce, 1);
    
    ctx->aad_len = 0;
    ctx->ciphertext_len = 0;
    ctx->encrypt = true;
}

void chacha20_poly1305_init_decrypt(ChaCha20Poly1305Context *ctx,
                                     const uint8_t key[32],
                                     const uint8_t nonce[12]) {
    chacha20_poly1305_init_encrypt(ctx, key, nonce);
    ctx->encrypt = false;
}

void chacha20_poly1305_aad(ChaCha20Poly1305Context *ctx,
                           const uint8_t *aad,
                           size_t len) {
    poly1305_update(&ctx->poly, aad, len);
    ctx->aad_len += len;
}

void chacha20_poly1305_encrypt_update(ChaCha20Poly1305Context *ctx,
                                       uint8_t *ciphertext,
                                       const uint8_t *plaintext,
                                       size_t len) {
    // Pad AAD if this is first ciphertext
    if (ctx->ciphertext_len == 0 && ctx->aad_len > 0) {
        pad16(&ctx->poly, ctx->aad_len);
    }
    
    chacha20_encrypt(&ctx->chacha, ciphertext, plaintext, len);
    poly1305_update(&ctx->poly, ciphertext, len);
    ctx->ciphertext_len += len;
}

void chacha20_poly1305_decrypt_update(ChaCha20Poly1305Context *ctx,
                                       uint8_t *plaintext,
                                       const uint8_t *ciphertext,
                                       size_t len) {
    // Pad AAD if this is first ciphertext
    if (ctx->ciphertext_len == 0 && ctx->aad_len > 0) {
        pad16(&ctx->poly, ctx->aad_len);
    }
    
    poly1305_update(&ctx->poly, ciphertext, len);
    chacha20_encrypt(&ctx->chacha, plaintext, ciphertext, len);
    ctx->ciphertext_len += len;
}

static void chacha20_poly1305_finalize(ChaCha20Poly1305Context *ctx, uint8_t tag[16]) {
    // Pad ciphertext
    pad16(&ctx->poly, ctx->ciphertext_len);
    
    // Append lengths
    uint8_t lengths[16];
    uint64_t aad_len = ctx->aad_len;
    uint64_t ct_len = ctx->ciphertext_len;
    
    lengths[0] = aad_len; lengths[1] = aad_len >> 8;
    lengths[2] = aad_len >> 16; lengths[3] = aad_len >> 24;
    lengths[4] = aad_len >> 32; lengths[5] = aad_len >> 40;
    lengths[6] = aad_len >> 48; lengths[7] = aad_len >> 56;
    lengths[8] = ct_len; lengths[9] = ct_len >> 8;
    lengths[10] = ct_len >> 16; lengths[11] = ct_len >> 24;
    lengths[12] = ct_len >> 32; lengths[13] = ct_len >> 40;
    lengths[14] = ct_len >> 48; lengths[15] = ct_len >> 56;
    
    poly1305_update(&ctx->poly, lengths, 16);
    poly1305_final(&ctx->poly, tag);
}

void chacha20_poly1305_encrypt_final(ChaCha20Poly1305Context *ctx, uint8_t tag[16]) {
    chacha20_poly1305_finalize(ctx, tag);
    crypto_wipe(&ctx->chacha, sizeof(ctx->chacha));
}

bool chacha20_poly1305_decrypt_final(ChaCha20Poly1305Context *ctx, const uint8_t tag[16]) {
    uint8_t computed_tag[16];
    chacha20_poly1305_finalize(ctx, computed_tag);
    
    bool valid = (crypto_verify(tag, computed_tag, 16) == 0);
    
    crypto_wipe(computed_tag, sizeof(computed_tag));
    crypto_wipe(&ctx->chacha, sizeof(ctx->chacha));
    
    return valid;
}

// ============================================================================
// HIGH-LEVEL ONE-SHOT FUNCTIONS
// ============================================================================

void chacha20_poly1305_encrypt(uint8_t *ciphertext,
                                uint8_t tag[16],
                                const uint8_t key[32],
                                const uint8_t nonce[12],
                                const uint8_t *plaintext,
                                size_t plaintext_len,
                                const uint8_t *aad,
                                size_t aad_len) {
    ChaCha20Poly1305Context ctx;
    chacha20_poly1305_init_encrypt(&ctx, key, nonce);
    if (aad_len > 0) {
        chacha20_poly1305_aad(&ctx, aad, aad_len);
    }
    chacha20_poly1305_encrypt_update(&ctx, ciphertext, plaintext, plaintext_len);
    chacha20_poly1305_encrypt_final(&ctx, tag);
}

bool chacha20_poly1305_decrypt(uint8_t *plaintext,
                                const uint8_t key[32],
                                const uint8_t nonce[12],
                                const uint8_t *ciphertext,
                                size_t ciphertext_len,
                                const uint8_t tag[16],
                                const uint8_t *aad,
                                size_t aad_len) {
    ChaCha20Poly1305Context ctx;
    chacha20_poly1305_init_decrypt(&ctx, key, nonce);
    if (aad_len > 0) {
        chacha20_poly1305_aad(&ctx, aad, aad_len);
    }
    chacha20_poly1305_decrypt_update(&ctx, plaintext, ciphertext, ciphertext_len);
    
    if (!chacha20_poly1305_decrypt_final(&ctx, tag)) {
        // Authentication failed - wipe plaintext
        crypto_wipe(plaintext, ciphertext_len);
        return false;
    }
    
    return true;
}
