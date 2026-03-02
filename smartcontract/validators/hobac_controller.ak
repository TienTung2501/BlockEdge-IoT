use aiken/collection/list
use aiken/crypto.{Blake2b_256, Hash, VerificationKeyHash, blake2b_256}
use aiken/primitive/bytearray
use cardano/transaction.{OutputReference, Transaction}

// ============================================================================
// HoBAC (Higher-order Attribute Based Access Control) Smart Contract
// Based on the paper's HoBAC model implementation
// ============================================================================

// ============================================================================
// TYPES - HoBAC Model
// ============================================================================

/// Entity type in HoBAC model
pub type EntityType {
  Subject
  // Entity requesting access
  Object
  // Resource being accessed
  Context
}

// Environmental/operational context

/// Attribute definition
pub type Attribute {
  attr_id: ByteArray,
  attr_name: ByteArray,
  attr_value: ByteArray,
  attr_type: ByteArray,
  // "string", "int", "bool", "bytes"
  priority: Int,
}

/// Entity in HoBAC - combines subject, object, context
pub type Entity {
  entity_id: ByteArray,
  entity_type: EntityType,
  attributes: List<Attribute>,
  parent_entity: Option<ByteArray>,
  // For hierarchical entities
  is_composite: Bool,
}

/// Access operation types
pub type OperationType {
  Read
  Write
  Execute
  Delete
  Admin
  Custom { op_name: ByteArray }
}

/// Condition for policy evaluation
pub type PolicyCondition {
  attribute_id: ByteArray,
  operator: ByteArray,
  // "eq", "ne", "gt", "lt", "gte", "lte", "contains"
  expected_value: ByteArray,
}

/// Access rule in HoBAC
pub type AccessRule {
  rule_id: ByteArray,
  subject_conditions: List<PolicyCondition>,
  object_conditions: List<PolicyCondition>,
  context_conditions: List<PolicyCondition>,
  allowed_operations: List<OperationType>,
  effect: Bool,
  // True = Permit, False = Deny
  priority: Int,
}

/// HoBAC Policy
pub type Policy {
  policy_id: ByteArray,
  policy_name: ByteArray,
  rules: List<AccessRule>,
  combining_algorithm: ByteArray,
  // "deny-overrides", "permit-overrides", "first-applicable"
  valid_from: Int,
  valid_until: Int,
  is_active: Bool,
}

/// Access request
pub type AccessRequest {
  request_id: ByteArray,
  subject_id: ByteArray,
  object_id: ByteArray,
  context_id: ByteArray,
  requested_operation: OperationType,
  timestamp: Int,
}

/// Access decision
pub type AccessDecision {
  Permit
  Deny
  NotApplicable
  Indeterminate
}

/// HoBAC Registry Datum
pub type HoBACDatum {
  admin: VerificationKeyHash,
  entities: List<Entity>,
  policies: List<Policy>,
  access_log_hash: Hash<Blake2b_256, ByteArray>,
  nonce: Int,
}

/// HoBAC Actions
pub type HoBACAction {
  /// Register new entity
  RegisterEntity { entity: Entity }
  /// Update entity attributes
  UpdateEntityAttributes {
    entity_id: ByteArray,
    new_attributes: List<Attribute>,
  }
  /// Remove entity
  RemoveEntity { entity_id: ByteArray }
  /// Create composite entity (aggregation)
  CreateCompositeEntity {
    new_entity_id: ByteArray,
    component_ids: List<ByteArray>,
    entity_type: EntityType,
  }
  /// Add policy
  AddPolicy { policy: Policy }
  /// Update policy
  UpdatePolicy { policy_id: ByteArray, updated_rules: List<AccessRule> }
  /// Remove policy
  RemovePolicy { policy_id: ByteArray }
  /// Evaluate access request (for on-chain verification)
  EvaluateAccess { request: AccessRequest }
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/// Find entity by ID
fn find_entity(entities: List<Entity>, entity_id: ByteArray) -> Option<Entity> {
  list.find(entities, fn(e) { e.entity_id == entity_id })
}

/// Check if entity exists
fn entity_exists(entities: List<Entity>, entity_id: ByteArray) -> Bool {
  list.any(entities, fn(e) { e.entity_id == entity_id })
}

/// Find policy by ID
fn find_policy(policies: List<Policy>, policy_id: ByteArray) -> Option<Policy> {
  list.find(policies, fn(p) { p.policy_id == policy_id })
}

/// Check if policy exists
fn policy_exists(policies: List<Policy>, policy_id: ByteArray) -> Bool {
  list.any(policies, fn(p) { p.policy_id == policy_id })
}

/// Get attribute value from entity
fn get_attribute_value(entity: Entity, attr_id: ByteArray) -> Option<ByteArray> {
  when list.find(entity.attributes, fn(a) { a.attr_id == attr_id }) is {
    Some(attr) -> Some(attr.attr_value)
    None -> None
  }
}

/// Evaluate a single condition
fn evaluate_condition(entity: Entity, condition: PolicyCondition) -> Bool {
  when get_attribute_value(entity, condition.attribute_id) is {
    Some(value) ->
      // Simple equality check (can be extended for other operators)
      if condition.operator == "eq" {
        value == condition.expected_value
      } else if condition.operator == "ne" {
        value != condition.expected_value
      } else {
        // For complex operators, default to False (would need off-chain evaluation)
        False
      }
    None -> False
  }
}

/// Evaluate all conditions for an entity
fn evaluate_all_conditions(
  entity: Entity,
  conditions: List<PolicyCondition>,
) -> Bool {
  list.all(conditions, fn(c) { evaluate_condition(entity, c) })
}

/// Check if operation matches allowed operations
fn operation_allowed(
  allowed: List<OperationType>,
  requested: OperationType,
) -> Bool {
  list.any(
    allowed,
    fn(op) {
      when (op, requested) is {
        (Read, Read) -> True
        (Write, Write) -> True
        (Execute, Execute) -> True
        (Delete, Delete) -> True
        (Admin, Admin) -> True
        (Custom { op_name: n1 }, Custom { op_name: n2 }) -> n1 == n2
        (Admin, _) -> True
        // Admin has all permissions
        _ -> False
      }
    },
  )
}

/// Evaluate a single rule
fn evaluate_rule(
  rule: AccessRule,
  subject: Entity,
  object: Entity,
  context: Entity,
  requested_op: OperationType,
) -> AccessDecision {
  let subject_match = evaluate_all_conditions(subject, rule.subject_conditions)
  let object_match = evaluate_all_conditions(object, rule.object_conditions)
  let context_match = evaluate_all_conditions(context, rule.context_conditions)
  let op_match = operation_allowed(rule.allowed_operations, requested_op)
  if subject_match && object_match && context_match && op_match {
    if rule.effect {
      Permit
    } else {
      Deny
    }
  } else {
    NotApplicable
  }
}

/// Check if policy is valid (time-based)
fn is_policy_valid(policy: Policy, current_time: Int) -> Bool {
  policy.is_active && current_time >= policy.valid_from && current_time <= policy.valid_until
}

/// Verify the transaction is signed by the expected key
fn signed_by(tx: Transaction, vkh: VerificationKeyHash) -> Bool {
  list.any(tx.extra_signatories, fn(signer) { signer == vkh })
}

/// Merge attributes from multiple entities (for composite entities)
fn merge_attributes(entities: List<Entity>) -> List<Attribute> {
  list.flat_map(entities, fn(e) { e.attributes })
}

// ============================================================================
// VALIDATOR - HoBAC Access Control
// ============================================================================

validator hobac_controller {
  spend(
    datum_opt: Option<HoBACDatum>,
    redeemer: HoBACAction,
    _own_ref: OutputReference,
    tx: Transaction,
  ) {
    expect Some(datum) = datum_opt

    when redeemer is {
      RegisterEntity { entity } -> {
        // Only admin can register entities
        let is_admin = signed_by(tx, datum.admin)
        // Entity should not already exist
        let is_new = !entity_exists(datum.entities, entity.entity_id)
        // Entity must have valid ID
        let valid_id = bytearray.length(entity.entity_id) > 0
        is_admin && is_new && valid_id
      }

      UpdateEntityAttributes { entity_id, new_attributes } -> {
        // Only admin can update entities
        let is_admin = signed_by(tx, datum.admin)
        // Entity must exist
        let exists = entity_exists(datum.entities, entity_id)
        // New attributes must not be empty
        let valid_attrs = list.length(new_attributes) > 0
        is_admin && exists && valid_attrs
      }

      RemoveEntity { entity_id } -> {
        // Only admin can remove entities
        let is_admin = signed_by(tx, datum.admin)
        // Entity must exist
        let exists = entity_exists(datum.entities, entity_id)
        is_admin && exists
      }

      CreateCompositeEntity { new_entity_id, component_ids, entity_type: _ } -> {
        // Only admin can create composite entities
        let is_admin = signed_by(tx, datum.admin)
        // New entity ID should not exist
        let is_new = !entity_exists(datum.entities, new_entity_id)
        // All component entities must exist
        let all_exist =
          list.all(component_ids, fn(id) { entity_exists(datum.entities, id) })
        // Must have at least 2 components
        let valid_composite = list.length(component_ids) >= 2
        is_admin && is_new && all_exist && valid_composite
      }

      AddPolicy { policy } -> {
        // Only admin can add policies
        let is_admin = signed_by(tx, datum.admin)
        // Policy should not already exist
        let is_new = !policy_exists(datum.policies, policy.policy_id)
        // Policy must have valid time range
        let valid_time = policy.valid_until > policy.valid_from
        // Policy must have at least one rule
        let has_rules = list.length(policy.rules) > 0
        is_admin && is_new && valid_time && has_rules
      }

      UpdatePolicy { policy_id, updated_rules } -> {
        // Only admin can update policies
        let is_admin = signed_by(tx, datum.admin)
        // Policy must exist
        let exists = policy_exists(datum.policies, policy_id)
        // Updated rules must not be empty
        let valid_rules = list.length(updated_rules) > 0
        is_admin && exists && valid_rules
      }

      RemovePolicy { policy_id } -> {
        // Only admin can remove policies
        let is_admin = signed_by(tx, datum.admin)
        // Policy must exist
        let exists = policy_exists(datum.policies, policy_id)
        is_admin && exists
      }

      EvaluateAccess { request } -> {
        // Find subject, object, and context entities
        let subject_opt = find_entity(datum.entities, request.subject_id)
        let object_opt = find_entity(datum.entities, request.object_id)
        let context_opt = find_entity(datum.entities, request.context_id)
        when (subject_opt, object_opt, context_opt) is {
          (Some(subject), Some(object), Some(context)) -> {
            // All entities must exist and be properly typed
            let subject_valid =
              when subject.entity_type is {
                Subject -> True
                _ -> False
              }
            let object_valid =
              when object.entity_type is {
                Object -> True
                _ -> False
              }
            let context_valid =
              when context.entity_type is {
                Context -> True
                _ -> False
              }
            subject_valid && object_valid && context_valid
          }
          _ -> False
        }
      }
    }
  }

  else(_) {
    fail
  }
}
