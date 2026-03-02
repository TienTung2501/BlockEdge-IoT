//! ChaCha20-Poly1305 AEAD Cryptography Module

use chacha20poly1305::{
    aead::{Aead, KeyInit, Payload},
    ChaCha20Poly1305, Key, Nonce,
};
use ed25519_dalek::{SigningKey, VerifyingKey, Signature, Signer, Verifier};
use hkdf::Hkdf;
use hmac::{Hmac, Mac};
use rand::RngCore;
use sha2::Sha256;
use thiserror::Error;

pub const KEY_SIZE: usize = 32;
pub const NONCE_SIZE: usize = 12;
pub const TAG_SIZE: usize = 16;

#[derive(Error, Debug)]
pub enum CryptoError {
    #[error("Encryption failed")]
    EncryptionFailed,
    
    #[error("Decryption failed: authentication tag mismatch")]
    DecryptionFailed,
    
    #[error("Invalid key size: expected {expected}, got {got}")]
    InvalidKeySize { expected: usize, got: usize },
    
    #[error("Invalid nonce size: expected {expected}, got {got}")]
    InvalidNonceSize { expected: usize, got: usize },
    
    #[error("Signature verification failed")]
    SignatureVerificationFailed,
    
    #[error("Key derivation failed")]
    KeyDerivationFailed,
}

/// ChaCha20-Poly1305 AEAD cipher wrapper
pub struct AeadCipher {
    cipher: ChaCha20Poly1305,
}

impl AeadCipher {
    /// Create a new cipher with the given key
    pub fn new(key: &[u8]) -> Result<Self, CryptoError> {
        if key.len() != KEY_SIZE {
            return Err(CryptoError::InvalidKeySize {
                expected: KEY_SIZE,
                got: key.len(),
            });
        }
        
        let key = Key::from_slice(key);
        let cipher = ChaCha20Poly1305::new(key);
        
        Ok(Self { cipher })
    }
    
    /// Generate a random nonce
    pub fn generate_nonce() -> [u8; NONCE_SIZE] {
        let mut nonce = [0u8; NONCE_SIZE];
        rand::thread_rng().fill_bytes(&mut nonce);
        nonce
    }
    
    /// Encrypt plaintext with optional AAD
    /// Returns: nonce || ciphertext || tag
    pub fn encrypt(&self, plaintext: &[u8], aad: Option<&[u8]>) -> Result<Vec<u8>, CryptoError> {
        let nonce_bytes = Self::generate_nonce();
        let nonce = Nonce::from_slice(&nonce_bytes);
        
        let payload = match aad {
            Some(aad) => Payload { msg: plaintext, aad },
            None => Payload { msg: plaintext, aad: &[] },
        };
        
        let ciphertext = self.cipher
            .encrypt(nonce, payload)
            .map_err(|_| CryptoError::EncryptionFailed)?;
        
        // Prepend nonce to ciphertext
        let mut result = Vec::with_capacity(NONCE_SIZE + ciphertext.len());
        result.extend_from_slice(&nonce_bytes);
        result.extend_from_slice(&ciphertext);
        
        Ok(result)
    }
    
    /// Decrypt ciphertext (nonce || ciphertext || tag format)
    pub fn decrypt(&self, data: &[u8], aad: Option<&[u8]>) -> Result<Vec<u8>, CryptoError> {
        if data.len() < NONCE_SIZE + TAG_SIZE {
            return Err(CryptoError::DecryptionFailed);
        }
        
        let (nonce_bytes, ciphertext) = data.split_at(NONCE_SIZE);
        let nonce = Nonce::from_slice(nonce_bytes);
        
        let payload = match aad {
            Some(aad) => Payload { msg: ciphertext, aad },
            None => Payload { msg: ciphertext, aad: &[] },
        };
        
        self.cipher
            .decrypt(nonce, payload)
            .map_err(|_| CryptoError::DecryptionFailed)
    }
    
    /// Encrypt with specific nonce (for deterministic encryption)
    pub fn encrypt_with_nonce(
        &self,
        plaintext: &[u8],
        nonce: &[u8; NONCE_SIZE],
        aad: Option<&[u8]>,
    ) -> Result<Vec<u8>, CryptoError> {
        let nonce = Nonce::from_slice(nonce);
        
        let payload = match aad {
            Some(aad) => Payload { msg: plaintext, aad },
            None => Payload { msg: plaintext, aad: &[] },
        };
        
        self.cipher
            .encrypt(nonce, payload)
            .map_err(|_| CryptoError::EncryptionFailed)
    }
    
    /// Decrypt with specific nonce
    pub fn decrypt_with_nonce(
        &self,
        ciphertext: &[u8],
        nonce: &[u8; NONCE_SIZE],
        aad: Option<&[u8]>,
    ) -> Result<Vec<u8>, CryptoError> {
        let nonce = Nonce::from_slice(nonce);
        
        let payload = match aad {
            Some(aad) => Payload { msg: ciphertext, aad },
            None => Payload { msg: ciphertext, aad: &[] },
        };
        
        self.cipher
            .decrypt(nonce, payload)
            .map_err(|_| CryptoError::DecryptionFailed)
    }
}

/// Key pair for digital signatures
pub struct SignatureKeyPair {
    signing_key: SigningKey,
    verifying_key: VerifyingKey,
}

impl SignatureKeyPair {
    /// Generate a new random key pair
    pub fn generate() -> Self {
        let signing_key = SigningKey::generate(&mut rand::thread_rng());
        let verifying_key = signing_key.verifying_key();
        
        Self {
            signing_key,
            verifying_key,
        }
    }
    
    /// Create from existing private key bytes
    pub fn from_bytes(bytes: &[u8; 32]) -> Result<Self, CryptoError> {
        let signing_key = SigningKey::from_bytes(bytes);
        let verifying_key = signing_key.verifying_key();
        
        Ok(Self {
            signing_key,
            verifying_key,
        })
    }
    
    /// Get public key bytes
    pub fn public_key_bytes(&self) -> [u8; 32] {
        self.verifying_key.to_bytes()
    }
    
    /// Get private key bytes
    pub fn private_key_bytes(&self) -> [u8; 32] {
        self.signing_key.to_bytes()
    }
    
    /// Sign a message
    pub fn sign(&self, message: &[u8]) -> [u8; 64] {
        let signature = self.signing_key.sign(message);
        signature.to_bytes()
    }
    
    /// Verify a signature
    pub fn verify(&self, message: &[u8], signature: &[u8; 64]) -> Result<(), CryptoError> {
        let sig = Signature::from_bytes(signature);
        self.verifying_key
            .verify(message, &sig)
            .map_err(|_| CryptoError::SignatureVerificationFailed)
    }
}

/// Verify a signature with a public key
pub fn verify_signature(
    public_key: &[u8; 32],
    message: &[u8],
    signature: &[u8; 64],
) -> Result<(), CryptoError> {
    let verifying_key = VerifyingKey::from_bytes(public_key)
        .map_err(|_| CryptoError::SignatureVerificationFailed)?;
    let sig = Signature::from_bytes(signature);
    
    verifying_key
        .verify(message, &sig)
        .map_err(|_| CryptoError::SignatureVerificationFailed)
}

/// Compute HMAC-SHA256
pub fn hmac_sha256(key: &[u8], data: &[u8]) -> [u8; 32] {
    let mut mac = Hmac::<Sha256>::new_from_slice(key).expect("HMAC key length is valid");
    mac.update(data);
    let result = mac.finalize();
    result.into_bytes().into()
}

/// Verify HMAC-SHA256 (constant-time)
pub fn verify_hmac(key: &[u8], data: &[u8], expected: &[u8; 32]) -> bool {
    let computed = hmac_sha256(key, data);
    constant_time_eq(&computed, expected)
}

/// Derive key using HKDF-SHA256
pub fn derive_key(
    ikm: &[u8],
    salt: Option<&[u8]>,
    info: &[u8],
    output_len: usize,
) -> Result<Vec<u8>, CryptoError> {
    let hkdf = Hkdf::<Sha256>::new(salt, ikm);
    let mut output = vec![0u8; output_len];
    
    hkdf.expand(info, &mut output)
        .map_err(|_| CryptoError::KeyDerivationFailed)?;
    
    Ok(output)
}

/// Generate random bytes
pub fn random_bytes(len: usize) -> Vec<u8> {
    let mut bytes = vec![0u8; len];
    rand::thread_rng().fill_bytes(&mut bytes);
    bytes
}

/// Generate random bytes into fixed array
pub fn random_bytes_fixed<const N: usize>() -> [u8; N] {
    let mut bytes = [0u8; N];
    rand::thread_rng().fill_bytes(&mut bytes);
    bytes
}

/// Constant-time byte comparison
pub fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    
    let mut result = 0u8;
    for (x, y) in a.iter().zip(b.iter()) {
        result |= x ^ y;
    }
    
    result == 0
}

/// Securely zero memory
pub fn secure_zero(data: &mut [u8]) {
    for byte in data.iter_mut() {
        unsafe {
            std::ptr::write_volatile(byte, 0);
        }
    }
    std::sync::atomic::compiler_fence(std::sync::atomic::Ordering::SeqCst);
}

#[cfg(test)]
mod tests {
    use super::*;
    
    #[test]
    fn test_aead_encrypt_decrypt() {
        let key = random_bytes_fixed::<32>();
        let cipher = AeadCipher::new(&key).unwrap();
        
        let plaintext = b"Hello, IoT World!";
        let aad = b"additional data";
        
        let ciphertext = cipher.encrypt(plaintext, Some(aad)).unwrap();
        let decrypted = cipher.decrypt(&ciphertext, Some(aad)).unwrap();
        
        assert_eq!(plaintext.as_slice(), decrypted.as_slice());
    }
    
    #[test]
    fn test_aead_tamper_detection() {
        let key = random_bytes_fixed::<32>();
        let cipher = AeadCipher::new(&key).unwrap();
        
        let plaintext = b"Secret message";
        let mut ciphertext = cipher.encrypt(plaintext, None).unwrap();
        
        // Tamper with ciphertext
        ciphertext[NONCE_SIZE] ^= 0xFF;
        
        let result = cipher.decrypt(&ciphertext, None);
        assert!(result.is_err());
    }
    
    #[test]
    fn test_signature() {
        let keypair = SignatureKeyPair::generate();
        let message = b"Sign this message";
        
        let signature = keypair.sign(message);
        assert!(keypair.verify(message, &signature).is_ok());
        
        // Tamper with message
        let mut tampered = message.to_vec();
        tampered[0] ^= 0xFF;
        assert!(keypair.verify(&tampered, &signature).is_err());
    }
    
    #[test]
    fn test_hmac() {
        let key = b"secret_key";
        let data = b"data to authenticate";
        
        let mac = hmac_sha256(key, data);
        assert!(verify_hmac(key, data, &mac));
        
        // Wrong data
        assert!(!verify_hmac(key, b"wrong data", &mac));
    }
    
    #[test]
    fn test_key_derivation() {
        let ikm = random_bytes(32);
        let salt = random_bytes(32);
        let info = b"key derivation context";
        
        let key1 = derive_key(&ikm, Some(&salt), info, 32).unwrap();
        let key2 = derive_key(&ikm, Some(&salt), info, 32).unwrap();
        
        assert_eq!(key1, key2);
        
        // Different info produces different key
        let key3 = derive_key(&ikm, Some(&salt), b"different context", 32).unwrap();
        assert_ne!(key1, key3);
    }
}
