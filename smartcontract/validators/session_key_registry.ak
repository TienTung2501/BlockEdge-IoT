use aiken/collection/list
use aiken/crypto.{Blake2b_256, Hash, VerificationKeyHash, blake2b_256}
use aiken/primitive/bytearray
use cardano/transaction.{OutputReference, Transaction}

// ============================================================================
// Session Key Management Smart Contract
// Based on ChaCha20 Session Key Exchange Protocol
// ============================================================================

// ============================================================================
// TYPES - Session Management
// ============================================================================

/// Session key commitment (used for secure key exchange)
pub type KeyCommitment {
  commitment_hash: Hash<Blake2b_256, ByteArray>,
  node_id: ByteArray,
  timestamp: Int,
  expiry: Int,
}

/// Session state
pub type SessionState {
  Pending
  Active
  Expired
  Revoked
}

/// Session record stored on-chain
pub type SessionRecord {
  session_id: ByteArray,
  initiator_id: ByteArray,
  responder_id: ByteArray,
  key_commitment: KeyCommitment,
  state: SessionState,
  created_at: Int,
  expires_at: Int,
  nonce: ByteArray,
}

/// Session registry datum
pub type SessionRegistryDatum {
  registry_owner: VerificationKeyHash,
  active_sessions: List<SessionRecord>,
  max_sessions: Int,
  session_timeout: Int,
  nonce: Int,
}

/// Actions for session management
pub type SessionAction {
  /// Initiate new session (Phase 1)
  InitiateSession {
    initiator_id: ByteArray,
    responder_id: ByteArray,
    commitment: KeyCommitment,
    nonce: ByteArray,
  }
  /// Accept session (Phase 2)
  AcceptSession { session_id: ByteArray, responder_commitment: KeyCommitment }
  /// Complete session establishment (Phase 3)
  CompleteSession {
    session_id: ByteArray,
    final_commitment: Hash<Blake2b_256, ByteArray>,
  }
  /// Revoke active session
  RevokeSession { session_id: ByteArray, reason: ByteArray }
  /// Cleanup expired sessions
  CleanupExpired { current_time: Int }
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/// Find session by ID
fn find_session(
  sessions: List<SessionRecord>,
  session_id: ByteArray,
) -> Option<SessionRecord> {
  list.find(sessions, fn(s) { s.session_id == session_id })
}

/// Check if session exists
fn session_exists(sessions: List<SessionRecord>, session_id: ByteArray) -> Bool {
  list.any(sessions, fn(s) { s.session_id == session_id })
}

/// Count active sessions for a node
fn count_node_sessions(sessions: List<SessionRecord>, node_id: ByteArray) -> Int {
  list.foldr(
    sessions,
    0,
    fn(s, acc) {
      when s.state is {
        Active ->
          if s.initiator_id == node_id || s.responder_id == node_id {
            acc + 1
          } else {
            acc
          }
        _ -> acc
      }
    },
  )
}

/// Generate session ID from inputs
fn generate_session_id(
  initiator: ByteArray,
  responder: ByteArray,
  nonce: ByteArray,
) -> ByteArray {
  let combined = bytearray.concat(bytearray.concat(initiator, responder), nonce)
  blake2b_256(combined)
}

/// Check if session is expired
fn is_session_expired(session: SessionRecord, current_time: Int) -> Bool {
  current_time > session.expires_at
}

/// Filter expired sessions
fn remove_expired_sessions(
  sessions: List<SessionRecord>,
  current_time: Int,
) -> List<SessionRecord> {
  list.filter(sessions, fn(s) { !is_session_expired(s, current_time) })
}

/// Verify the transaction is signed by the expected key
fn signed_by(tx: Transaction, vkh: VerificationKeyHash) -> Bool {
  list.any(tx.extra_signatories, fn(signer) { signer == vkh })
}

// ============================================================================
// VALIDATOR - Session Key Registry
// ============================================================================

validator session_key_registry {
  spend(
    datum_opt: Option<SessionRegistryDatum>,
    redeemer: SessionAction,
    _own_ref: OutputReference,
    tx: Transaction,
  ) {
    expect Some(datum) = datum_opt

    when redeemer is {
      InitiateSession { initiator_id, responder_id, commitment, nonce } -> {
        // Check max sessions limit
        let current_count = list.length(datum.active_sessions)
        let under_limit = current_count < datum.max_sessions
        // Generate session ID
        let session_id = generate_session_id(initiator_id, responder_id, nonce)
        // Session should not already exist
        let is_new = !session_exists(datum.active_sessions, session_id)
        // Commitment should be valid
        let valid_commitment =
          bytearray.length(commitment.commitment_hash) == 32
        // Nonce should not be empty
        let valid_nonce = bytearray.length(nonce) > 0
        under_limit && is_new && valid_commitment && valid_nonce
      }

      AcceptSession { session_id, responder_commitment } ->
        // Find the pending session
        when find_session(datum.active_sessions, session_id) is {
          Some(session) -> {
            // Session must be in Pending state
            let is_pending =
              when session.state is {
                Pending -> True
                _ -> False
              }
            // Responder commitment must be valid
            let valid_commitment =
              bytearray.length(responder_commitment.commitment_hash) == 32
            is_pending && valid_commitment
          }
          None -> False
        }

      CompleteSession { session_id, final_commitment } ->
        // Find the session
        when find_session(datum.active_sessions, session_id) is {
          Some(session) -> {
            // Session must be in Pending state (after both parties committed)
            let is_pending =
              when session.state is {
                Pending -> True
                _ -> False
              }
            // Final commitment must be valid
            let valid_commitment = bytearray.length(final_commitment) == 32
            is_pending && valid_commitment
          }
          None -> False
        }

      RevokeSession { session_id, reason: _ } -> {
        // Only registry owner can revoke
        let is_owner = signed_by(tx, datum.registry_owner)
        // Session must exist
        let exists = session_exists(datum.active_sessions, session_id)
        is_owner && exists
      }

      CleanupExpired { current_time } ->
        // Anyone can trigger cleanup of expired sessions
        // Just verify there are expired sessions to clean
        list.any(
          datum.active_sessions,
          fn(s) { is_session_expired(s, current_time) },
        )
    }
  }

  else(_) {
    fail
  }
}
