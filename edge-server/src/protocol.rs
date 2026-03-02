//! Authentication Protocol Implementation
//! 
//! Implements 3-phase authentication:
//! 1. Registration Phase
//! 2. Authentication Phase
//! 3. Session Establishment Phase

use crate::crypto::{self, AeadCipher, CryptoError, SignatureKeyPair};
use chrono::{DateTime, Duration, Utc};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use thiserror::Error;
use uuid::Uuid;

// ============================================================================
// ERROR TYPES
// ============================================================================

#[derive(Error, Debug)]
pub enum ProtocolError {
    #[error("Device not found: {0}")]
    DeviceNotFound(String),
    
    #[error("Device already registered: {0}")]
    DeviceAlreadyRegistered(String),
    
    #[error("Invalid signature")]
    InvalidSignature,
    
    #[error("Invalid proof")]
    InvalidProof,
    
    #[error("Session not found")]
    SessionNotFound,
    
    #[error("Session expired")]
    SessionExpired,
    
    #[error("Invalid state transition")]
    InvalidStateTransition,
    
    #[error("Crypto error: {0}")]
    CryptoError(#[from] CryptoError),
    
    #[error("Serialization error: {0}")]
    SerializationError(String),
}

// ============================================================================
// PROTOCOL MESSAGES
// ============================================================================

/// Phase 1: Registration Request
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RegistrationRequest {
    pub device_id: String,
    pub device_name: String,
    pub public_key: [u8; 32],
    pub attributes: DeviceAttributes,
    pub timestamp: i64,
    pub signature: [u8; 64],
}

/// Phase 1: Registration Response
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RegistrationResponse {
    pub status: RegistrationStatus,
    pub device_token: Option<[u8; 32]>,
    pub edge_public_key: [u8; 32],
    pub expiry: i64,
    pub signature: [u8; 64],
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum RegistrationStatus {
    Success,
    AlreadyRegistered,
    InvalidRequest,
    Rejected,
}

/// Phase 2: Authentication Challenge Request
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuthChallengeRequest {
    pub device_id: String,
    pub nonce1: [u8; 16],
    pub hash: [u8; 32],  // H(K, N1)
    pub timestamp: i64,
}

/// Phase 2: Authentication Challenge Response
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuthChallengeResponse {
    pub nonce1: [u8; 16],
    pub nonce2: [u8; 16],
    pub server_proof: [u8; 32],  // H(K, N2, N1, device_id)
    pub timestamp: i64,
    pub signature: [u8; 64],
}

/// Phase 2: Authentication Verify Request
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuthVerifyRequest {
    pub device_id: String,
    pub nonce2: [u8; 16],
    pub device_proof: [u8; 32],  // H(K, N1, N2, server_id)
    pub timestamp: i64,
    pub signature: [u8; 64],
}

/// Phase 2: Authentication Verify Response
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuthVerifyResponse {
    pub status: AuthStatus,
    pub session_id: [u8; 16],
    pub auth_token: [u8; 32],
    pub expires_at: i64,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum AuthStatus {
    Success,
    Failed,
    DeviceNotFound,
    InvalidProof,
}

/// Phase 3: Session Key Request
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SessionKeyRequest {
    pub session_id: [u8; 16],
    pub device_id: String,
    pub key_commitment: [u8; 32],
    pub ephemeral_public: [u8; 32],
    pub timestamp: i64,
    pub signature: [u8; 64],
}

/// Phase 3: Session Key Response
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SessionKeyResponse {
    pub status: SessionStatus,
    pub session_id: [u8; 16],
    pub server_ephemeral: [u8; 32],
    pub key_confirmation: [u8; 32],
    pub session_expiry: i64,
    pub encrypted_metadata: Vec<u8>,
    pub signature: [u8; 64],
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum SessionStatus {
    Success,
    Failed,
    InvalidSession,
    Expired,
}

// ============================================================================
// DEVICE ATTRIBUTES
// ============================================================================

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct DeviceAttributes {
    pub device_type: String,
    pub manufacturer: Option<String>,
    pub model: Option<String>,
    pub firmware_version: Option<String>,
    pub capabilities: Vec<String>,
    pub location: Option<String>,
    pub custom: HashMap<String, String>,
}

// ============================================================================
// SESSION MANAGEMENT
// ============================================================================

#[derive(Debug, Clone)]
pub struct AuthSession {
    pub session_id: [u8; 16],
    pub device_id: String,
    pub phase: AuthPhase,
    pub nonce1: [u8; 16],
    pub nonce2: [u8; 16],
    pub auth_token: [u8; 32],
    pub session_key: Option<[u8; 32]>,
    pub created_at: DateTime<Utc>,
    pub expires_at: DateTime<Utc>,
    pub last_activity: DateTime<Utc>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum AuthPhase {
    PendingChallenge,
    PendingVerification,
    PendingSession,
    Established,
    Expired,
}

impl AuthSession {
    pub fn new(device_id: String, nonce1: [u8; 16], lifetime_secs: i64) -> Self {
        let now = Utc::now();
        let session_id = crypto::random_bytes_fixed::<16>();
        
        Self {
            session_id,
            device_id,
            phase: AuthPhase::PendingChallenge,
            nonce1,
            nonce2: [0u8; 16],
            auth_token: [0u8; 32],
            session_key: None,
            created_at: now,
            expires_at: now + Duration::seconds(lifetime_secs),
            last_activity: now,
        }
    }
    
    pub fn is_expired(&self) -> bool {
        Utc::now() > self.expires_at
    }
    
    pub fn touch(&mut self) {
        self.last_activity = Utc::now();
    }
}

// ============================================================================
// SESSION MANAGER
// ============================================================================

pub struct SessionManager {
    sessions: HashMap<[u8; 16], AuthSession>,
    device_sessions: HashMap<String, [u8; 16]>,
    session_lifetime: i64,
}

impl SessionManager {
    pub fn new(session_lifetime: i64) -> Self {
        Self {
            sessions: HashMap::new(),
            device_sessions: HashMap::new(),
            session_lifetime,
        }
    }
    
    pub fn create_session(&mut self, device_id: String, nonce1: [u8; 16]) -> &AuthSession {
        // Remove old session if exists
        if let Some(old_session_id) = self.device_sessions.get(&device_id) {
            self.sessions.remove(old_session_id);
        }
        
        let session = AuthSession::new(device_id.clone(), nonce1, self.session_lifetime);
        let session_id = session.session_id;
        
        self.sessions.insert(session_id, session);
        self.device_sessions.insert(device_id, session_id);
        
        self.sessions.get(&session_id).unwrap()
    }
    
    pub fn get_session(&self, session_id: &[u8; 16]) -> Option<&AuthSession> {
        self.sessions.get(session_id).filter(|s| !s.is_expired())
    }
    
    pub fn get_session_mut(&mut self, session_id: &[u8; 16]) -> Option<&mut AuthSession> {
        self.sessions.get_mut(session_id).filter(|s| !s.is_expired())
    }
    
    pub fn get_device_session(&self, device_id: &str) -> Option<&AuthSession> {
        self.device_sessions
            .get(device_id)
            .and_then(|id| self.get_session(id))
    }
    
    pub fn remove_session(&mut self, session_id: &[u8; 16]) {
        if let Some(session) = self.sessions.remove(session_id) {
            self.device_sessions.remove(&session.device_id);
        }
    }
    
    pub fn cleanup_expired(&mut self) {
        let expired: Vec<_> = self.sessions
            .iter()
            .filter(|(_, s)| s.is_expired())
            .map(|(id, _)| *id)
            .collect();
        
        for id in expired {
            self.remove_session(&id);
        }
    }
}

// ============================================================================
// PROTOCOL HANDLER
// ============================================================================

pub struct ProtocolHandler {
    server_keypair: SignatureKeyPair,
    server_id: String,
}

impl ProtocolHandler {
    pub fn new(server_id: String) -> Self {
        Self {
            server_keypair: SignatureKeyPair::generate(),
            server_id,
        }
    }
    
    pub fn server_public_key(&self) -> [u8; 32] {
        self.server_keypair.public_key_bytes()
    }
    
    /// Handle registration request
    pub fn handle_registration(
        &self,
        request: &RegistrationRequest,
        psk: &[u8; 32],
    ) -> Result<RegistrationResponse, ProtocolError> {
        // Verify request signature
        let request_bytes = self.serialize_registration_request(request)?;
        crypto::verify_signature(&request.public_key, &request_bytes, &request.signature)
            .map_err(|_| ProtocolError::InvalidSignature)?;
        
        // Generate device token
        let device_token: [u8; 32] = crypto::random_bytes_fixed();
        
        // Create response
        let expiry = Utc::now() + Duration::days(365);
        
        let mut response = RegistrationResponse {
            status: RegistrationStatus::Success,
            device_token: Some(device_token),
            edge_public_key: self.server_public_key(),
            expiry: expiry.timestamp_millis(),
            signature: [0u8; 64],
        };
        
        // Sign response
        let response_bytes = self.serialize_registration_response(&response)?;
        response.signature = self.server_keypair.sign(&response_bytes);
        
        Ok(response)
    }
    
    /// Handle authentication challenge
    pub fn handle_auth_challenge(
        &self,
        request: &AuthChallengeRequest,
        psk: &[u8; 32],
        session: &mut AuthSession,
    ) -> Result<AuthChallengeResponse, ProtocolError> {
        // Verify hash: H(K, N1)
        let expected_hash = crypto::hmac_sha256(psk, &request.nonce1);
        if !crypto::constant_time_eq(&expected_hash, &request.hash) {
            return Err(ProtocolError::InvalidProof);
        }
        
        // Generate server nonce
        let nonce2: [u8; 16] = crypto::random_bytes_fixed();
        session.nonce2 = nonce2;
        
        // Compute server proof: H(K, N2, N1, device_id)
        let mut proof_input = Vec::new();
        proof_input.extend_from_slice(psk);
        proof_input.extend_from_slice(&nonce2);
        proof_input.extend_from_slice(&request.nonce1);
        proof_input.extend_from_slice(request.device_id.as_bytes());
        
        let server_proof = crypto::hmac_sha256(psk, &proof_input);
        
        // Create response
        let mut response = AuthChallengeResponse {
            nonce1: request.nonce1,
            nonce2,
            server_proof,
            timestamp: Utc::now().timestamp_millis(),
            signature: [0u8; 64],
        };
        
        // Sign response
        let response_bytes = bincode::serialize(&response)
            .map_err(|e| ProtocolError::SerializationError(e.to_string()))?;
        response.signature = self.server_keypair.sign(&response_bytes);
        
        session.phase = AuthPhase::PendingVerification;
        session.touch();
        
        Ok(response)
    }
    
    /// Handle authentication verification
    pub fn handle_auth_verify(
        &self,
        request: &AuthVerifyRequest,
        psk: &[u8; 32],
        session: &mut AuthSession,
    ) -> Result<AuthVerifyResponse, ProtocolError> {
        if session.phase != AuthPhase::PendingVerification {
            return Err(ProtocolError::InvalidStateTransition);
        }
        
        // Verify device proof: H(K, N1, N2, server_id)
        let mut proof_input = Vec::new();
        proof_input.extend_from_slice(psk);
        proof_input.extend_from_slice(&session.nonce1);
        proof_input.extend_from_slice(&session.nonce2);
        proof_input.extend_from_slice(self.server_id.as_bytes());
        
        let expected_proof = crypto::hmac_sha256(psk, &proof_input);
        
        if !crypto::constant_time_eq(&expected_proof, &request.device_proof) {
            return Err(ProtocolError::InvalidProof);
        }
        
        // Generate auth token
        let auth_token: [u8; 32] = crypto::random_bytes_fixed();
        session.auth_token = auth_token;
        session.phase = AuthPhase::PendingSession;
        session.touch();
        
        Ok(AuthVerifyResponse {
            status: AuthStatus::Success,
            session_id: session.session_id,
            auth_token,
            expires_at: session.expires_at.timestamp_millis(),
        })
    }
    
    /// Handle session key establishment
    pub fn handle_session_key(
        &self,
        request: &SessionKeyRequest,
        psk: &[u8; 32],
        session: &mut AuthSession,
    ) -> Result<SessionKeyResponse, ProtocolError> {
        if session.phase != AuthPhase::PendingSession {
            return Err(ProtocolError::InvalidStateTransition);
        }
        
        // Generate server ephemeral key
        let server_ephemeral: [u8; 32] = crypto::random_bytes_fixed();
        
        // Derive session key using HKDF
        let mut ikm = Vec::new();
        ikm.extend_from_slice(&request.ephemeral_public);
        ikm.extend_from_slice(&server_ephemeral);
        ikm.extend_from_slice(psk);
        
        let mut salt = Vec::new();
        salt.extend_from_slice(&session.nonce1);
        salt.extend_from_slice(&session.nonce2);
        
        let session_key = crypto::derive_key(&ikm, Some(&salt), b"iot-edge-session-key-v1", 32)
            .map_err(|e| ProtocolError::CryptoError(e))?;
        
        let session_key: [u8; 32] = session_key.try_into().unwrap();
        session.session_key = Some(session_key);
        
        // Compute key confirmation
        let key_confirmation = crypto::hmac_sha256(&session_key, b"server-confirmation");
        
        // Encrypt session metadata
        let cipher = AeadCipher::new(&session_key)?;
        let metadata = serde_json::json!({
            "session_id": hex::encode(session.session_id),
            "device_id": session.device_id,
            "created_at": session.created_at.to_rfc3339(),
            "expires_at": session.expires_at.to_rfc3339(),
        });
        let encrypted_metadata = cipher.encrypt(metadata.to_string().as_bytes(), None)?;
        
        // Create response
        let mut response = SessionKeyResponse {
            status: SessionStatus::Success,
            session_id: session.session_id,
            server_ephemeral,
            key_confirmation,
            session_expiry: session.expires_at.timestamp_millis(),
            encrypted_metadata,
            signature: [0u8; 64],
        };
        
        // Sign response
        let response_bytes = bincode::serialize(&response)
            .map_err(|e| ProtocolError::SerializationError(e.to_string()))?;
        response.signature = self.server_keypair.sign(&response_bytes);
        
        session.phase = AuthPhase::Established;
        session.touch();
        
        tracing::info!("Session established for device: {}", session.device_id);
        
        Ok(response)
    }
    
    fn serialize_registration_request(&self, req: &RegistrationRequest) -> Result<Vec<u8>, ProtocolError> {
        // Serialize without signature for verification
        let mut data = Vec::new();
        data.extend_from_slice(req.device_id.as_bytes());
        data.extend_from_slice(req.device_name.as_bytes());
        data.extend_from_slice(&req.public_key);
        data.extend_from_slice(&req.timestamp.to_le_bytes());
        Ok(data)
    }
    
    fn serialize_registration_response(&self, resp: &RegistrationResponse) -> Result<Vec<u8>, ProtocolError> {
        let mut data = Vec::new();
        data.push(resp.status as u8);
        if let Some(token) = &resp.device_token {
            data.extend_from_slice(token);
        }
        data.extend_from_slice(&resp.edge_public_key);
        data.extend_from_slice(&resp.expiry.to_le_bytes());
        Ok(data)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    
    #[test]
    fn test_session_lifecycle() {
        let mut manager = SessionManager::new(3600);
        
        let device_id = "test-device".to_string();
        let nonce1 = crypto::random_bytes_fixed::<16>();
        
        let session = manager.create_session(device_id.clone(), nonce1);
        assert_eq!(session.phase, AuthPhase::PendingChallenge);
        assert!(!session.is_expired());
        
        let session_id = session.session_id;
        
        // Verify session retrieval
        assert!(manager.get_session(&session_id).is_some());
        assert!(manager.get_device_session(&device_id).is_some());
        
        // Remove session
        manager.remove_session(&session_id);
        assert!(manager.get_session(&session_id).is_none());
    }
}
