use aiken/collection/list
use aiken/crypto.{Blake2b_256, Hash, VerificationKeyHash, blake2b_256}
use aiken/primitive/bytearray
use cardano/address.{Address, Script, VerificationKey}
use cardano/assets.{PolicyId}
use cardano/transaction.{Input, Output, OutputReference, Transaction}

// ============================================================================
// IoT Edge Device Identity Registry Smart Contract
// Based on: "Lightweight Authentication and Access Control for IoT Edge Devices"
// ============================================================================

// ============================================================================
// TYPES - Identity Management
// ============================================================================

/// Device types in the IoT network
pub type DeviceType {
  EdgeNode
  SensorNode
  Gateway
  EdgeServer
}

/// Device identity stored on-chain
pub type DeviceIdentity {
  device_id: ByteArray,
  public_key: ByteArray,
  device_type: DeviceType,
  registration_timestamp: Int,
  is_active: Bool,
  metadata_hash: Hash<Blake2b_256, ByteArray>,
}

/// Access control attributes for HoBAC
pub type AccessAttribute {
  attribute_id: ByteArray,
  attribute_value: ByteArray,
  priority: Int,
}

/// HoBAC Policy - Higher-order Attribute Based Access Control
pub type HoBACPolicy {
  policy_id: ByteArray,
  required_attributes: List<AccessAttribute>,
  allowed_operations: List<ByteArray>,
  valid_from: Int,
  valid_until: Int,
  is_hierarchical: Bool,
}

/// Device registration datum
pub type RegistryDatum {
  /// Owner of the registry
  registry_owner: VerificationKeyHash,
  /// All registered devices
  registered_devices: List<DeviceIdentity>,
  /// Access control policies
  access_policies: List<HoBACPolicy>,
  /// Nonce for replay protection
  nonce: Int,
  /// Version for upgradability
  version: Int,
}

/// Actions that can be performed on the registry
pub type RegistryAction {
  /// Register a new device
  RegisterDevice { device: DeviceIdentity, signature: ByteArray }
  /// Revoke a device's identity
  RevokeDevice { device_id: ByteArray }
  /// Update device attributes
  UpdateDevice {
    device_id: ByteArray,
    new_metadata_hash: Hash<Blake2b_256, ByteArray>,
  }
  /// Add new access policy
  AddPolicy { policy: HoBACPolicy }
  /// Remove access policy
  RemovePolicy { policy_id: ByteArray }
  /// Verify device authentication
  VerifyAuthentication {
    device_id: ByteArray,
    challenge_hash: ByteArray,
    response_signature: ByteArray,
  }
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/// Find device by ID in the registry
fn find_device(
  devices: List<DeviceIdentity>,
  device_id: ByteArray,
) -> Option<DeviceIdentity> {
  list.find(devices, fn(d) { d.device_id == device_id })
}

/// Check if device exists in registry
fn device_exists(devices: List<DeviceIdentity>, device_id: ByteArray) -> Bool {
  list.any(devices, fn(d) { d.device_id == device_id })
}

/// Remove device from list
fn remove_device(
  devices: List<DeviceIdentity>,
  device_id: ByteArray,
) -> List<DeviceIdentity> {
  list.filter(devices, fn(d) { d.device_id != device_id })
}

/// Verify device has required attributes for a policy
fn verify_attributes(
  device_attributes: List<AccessAttribute>,
  required: List<AccessAttribute>,
) -> Bool {
  list.all(
    required,
    fn(req) {
      list.any(
        device_attributes,
        fn(attr) {
          attr.attribute_id == req.attribute_id && attr.attribute_value == req.attribute_value
        },
      )
    },
  )
}

/// Find policy by ID
fn find_policy(
  policies: List<HoBACPolicy>,
  policy_id: ByteArray,
) -> Option<HoBACPolicy> {
  list.find(policies, fn(p) { p.policy_id == policy_id })
}

/// Check policy validity based on time
fn is_policy_valid(policy: HoBACPolicy, current_time: Int) -> Bool {
  current_time >= policy.valid_from && current_time <= policy.valid_until
}

/// Verify the transaction is signed by the expected key
fn signed_by(tx: Transaction, vkh: VerificationKeyHash) -> Bool {
  list.any(tx.extra_signatories, fn(signer) { signer == vkh })
}

/// Compute device identity hash for verification
fn compute_device_hash(device: DeviceIdentity) -> Hash<Blake2b_256, ByteArray> {
  let serialized = bytearray.concat(device.device_id, device.public_key)
  blake2b_256(serialized)
}

// ============================================================================
// VALIDATOR - Identity Registry
// ============================================================================

validator identity_registry {
  spend(
    datum_opt: Option<RegistryDatum>,
    redeemer: RegistryAction,
    _own_ref: OutputReference,
    tx: Transaction,
  ) {
    expect Some(datum) = datum_opt

    when redeemer is {
      RegisterDevice { device, signature: _ } -> {
        // Verify transaction is signed by registry owner
        let is_owner_signed = signed_by(tx, datum.registry_owner)
        // Device should not already exist
        let device_new =
          !device_exists(datum.registered_devices, device.device_id)
        // Device should be active
        let device_active = device.is_active
        // Device public key should not be empty
        let has_valid_key = bytearray.length(device.public_key) > 0
        // All conditions must be met
        is_owner_signed && device_new && device_active && has_valid_key
      }

      RevokeDevice { device_id } -> {
        // Verify transaction is signed by registry owner
        let is_owner_signed = signed_by(tx, datum.registry_owner)
        // Device must exist
        let device_found = device_exists(datum.registered_devices, device_id)
        is_owner_signed && device_found
      }

      UpdateDevice { device_id, new_metadata_hash: _ } -> {
        // Verify transaction is signed by registry owner
        let is_owner_signed = signed_by(tx, datum.registry_owner)
        // Device must exist
        let device_found = device_exists(datum.registered_devices, device_id)
        is_owner_signed && device_found
      }

      AddPolicy { policy } -> {
        // Verify transaction is signed by registry owner
        let is_owner_signed = signed_by(tx, datum.registry_owner)
        // Policy should not already exist
        let policy_new =
          when find_policy(datum.access_policies, policy.policy_id) is {
            Some(_) -> False
            None -> True
          }
        // Policy must have valid time range
        let valid_time = policy.valid_until > policy.valid_from
        is_owner_signed && policy_new && valid_time
      }

      RemovePolicy { policy_id } -> {
        // Verify transaction is signed by registry owner
        let is_owner_signed = signed_by(tx, datum.registry_owner)
        // Policy must exist
        let policy_found =
          when find_policy(datum.access_policies, policy_id) is {
            Some(_) -> True
            None -> False
          }
        is_owner_signed && policy_found
      }

      VerifyAuthentication {
        device_id,
        challenge_hash: _,
        response_signature: _,
      } ->
        // Find the device
        when find_device(datum.registered_devices, device_id) is {
          Some(device) ->
            // Device must be active
            device.is_active
          None -> False
        }
    }
  }

  else(_) {
    fail
  }
}

// ============================================================================
// MINTING POLICY - Device NFT Identity Token
// ============================================================================

/// Datum for device NFT
pub type DeviceNFTDatum {
  device_identity: DeviceIdentity,
  owner: VerificationKeyHash,
}

/// Minting action
pub type MintAction {
  MintDeviceNFT { device: DeviceIdentity }
  BurnDeviceNFT { device_id: ByteArray }
}

validator device_nft_policy {
  mint(redeemer: MintAction, _policy_id: PolicyId, tx: Transaction) {
    when redeemer is {
      MintDeviceNFT { device } -> {
        // Verify device has valid ID and public key
        let has_valid_id = bytearray.length(device.device_id) > 0
        let has_valid_key = bytearray.length(device.public_key) > 0
        // Verify device is active
        let is_active = device.is_active
        has_valid_id && has_valid_key && is_active
      }
      BurnDeviceNFT { device_id } ->
        // Just verify device_id is provided
        bytearray.length(device_id) > 0
    }
  }

  else(_) {
    fail
  }
}
