//! HoBAC Access Control Module
//!
//! Higher-order Attribute-Based Access Control implementation

use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use thiserror::Error;

#[derive(Error, Debug)]
pub enum AccessError {
    #[error("Access denied: {0}")]
    AccessDenied(String),
    
    #[error("Policy not found: {0}")]
    PolicyNotFound(String),
    
    #[error("Invalid entity")]
    InvalidEntity,
    
    #[error("Policy evaluation failed: {0}")]
    EvaluationFailed(String),
}

// ============================================================================
// ENTITY TYPES
// ============================================================================

/// Subject entity (who is accessing)
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Subject {
    pub id: String,
    pub entity_type: SubjectType,
    pub attributes: HashMap<String, AttributeValue>,
    pub roles: HashSet<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum SubjectType {
    Device,
    User,
    Service,
    Group,
}

/// Object entity (what is being accessed)
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Object {
    pub id: String,
    pub entity_type: ObjectType,
    pub attributes: HashMap<String, AttributeValue>,
    pub owner: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum ObjectType {
    Resource,
    Data,
    Action,
    Service,
}

/// Context entity (environmental conditions)
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Context {
    pub timestamp: i64,
    pub location: Option<String>,
    pub network: Option<String>,
    pub attributes: HashMap<String, AttributeValue>,
}

/// Attribute values
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub enum AttributeValue {
    String(String),
    Integer(i64),
    Float(f64),
    Boolean(bool),
    List(Vec<AttributeValue>),
    Set(HashSet<String>),
}

impl AttributeValue {
    pub fn as_string(&self) -> Option<&str> {
        match self {
            AttributeValue::String(s) => Some(s),
            _ => None,
        }
    }
    
    pub fn as_bool(&self) -> Option<bool> {
        match self {
            AttributeValue::Boolean(b) => Some(*b),
            _ => None,
        }
    }
    
    pub fn as_int(&self) -> Option<i64> {
        match self {
            AttributeValue::Integer(i) => Some(*i),
            _ => None,
        }
    }
}

// ============================================================================
// ACCESS REQUEST
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AccessRequest {
    pub subject: Subject,
    pub object: Object,
    pub action: String,
    pub context: Context,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum AccessDecision {
    Permit,
    Deny,
    NotApplicable,
    Indeterminate,
}

// ============================================================================
// POLICY DEFINITIONS
// ============================================================================

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Policy {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub target: PolicyTarget,
    pub rules: Vec<Rule>,
    pub combining_algorithm: CombiningAlgorithm,
    pub priority: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PolicyTarget {
    pub subjects: Option<SubjectMatch>,
    pub objects: Option<ObjectMatch>,
    pub actions: Option<Vec<String>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SubjectMatch {
    pub types: Option<Vec<SubjectType>>,
    pub ids: Option<Vec<String>>,
    pub roles: Option<Vec<String>>,
    pub attributes: Option<Vec<AttributeCondition>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ObjectMatch {
    pub types: Option<Vec<ObjectType>>,
    pub ids: Option<Vec<String>>,
    pub attributes: Option<Vec<AttributeCondition>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AttributeCondition {
    pub key: String,
    pub operator: ConditionOperator,
    pub value: AttributeValue,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum ConditionOperator {
    Equal,
    NotEqual,
    GreaterThan,
    LessThan,
    GreaterOrEqual,
    LessOrEqual,
    Contains,
    StartsWith,
    EndsWith,
    In,
    NotIn,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Rule {
    pub id: String,
    pub effect: RuleEffect,
    pub conditions: Vec<Condition>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum RuleEffect {
    Permit,
    Deny,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Condition {
    pub attribute_path: String,  // e.g., "subject.attributes.department"
    pub operator: ConditionOperator,
    pub value: AttributeValue,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum CombiningAlgorithm {
    DenyOverrides,
    PermitOverrides,
    FirstApplicable,
    DenyUnlessPermit,
    PermitUnlessDeny,
}

// ============================================================================
// HIGHER-ORDER POLICIES
// ============================================================================

/// Policy that can reference other policies
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CompositePolicy {
    pub id: String,
    pub name: String,
    pub sub_policies: Vec<PolicyReference>,
    pub combining_algorithm: CombiningAlgorithm,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PolicyReference {
    pub policy_id: String,
    pub required: bool,
}

/// Delegation policy for hierarchical access control
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DelegationPolicy {
    pub id: String,
    pub delegator: String,
    pub delegatee: String,
    pub delegated_permissions: Vec<String>,
    pub constraints: Vec<Condition>,
    pub valid_from: i64,
    pub valid_until: i64,
    pub can_delegate: bool,  // Allow further delegation
}

// ============================================================================
// ACCESS CONTROLLER
// ============================================================================

pub struct AccessController {
    policies: HashMap<String, Policy>,
    composite_policies: HashMap<String, CompositePolicy>,
    delegations: HashMap<String, Vec<DelegationPolicy>>,
}

impl AccessController {
    pub fn new() -> Self {
        let mut controller = Self {
            policies: HashMap::new(),
            composite_policies: HashMap::new(),
            delegations: HashMap::new(),
        };
        
        // Add default policies
        controller.add_default_policies();
        controller
    }
    
    fn add_default_policies(&mut self) {
        // Allow authenticated devices to send data
        let device_data_policy = Policy {
            id: "policy-device-data".to_string(),
            name: "Device Data Submission".to_string(),
            description: Some("Allow devices to submit sensor data".to_string()),
            target: PolicyTarget {
                subjects: Some(SubjectMatch {
                    types: Some(vec![SubjectType::Device]),
                    ids: None,
                    roles: None,
                    attributes: None,
                }),
                objects: Some(ObjectMatch {
                    types: Some(vec![ObjectType::Resource]),
                    ids: Some(vec!["sensor-data".to_string()]),
                    attributes: None,
                }),
                actions: Some(vec!["write".to_string(), "publish".to_string()]),
            },
            rules: vec![
                Rule {
                    id: "rule-authenticated".to_string(),
                    effect: RuleEffect::Permit,
                    conditions: vec![
                        Condition {
                            attribute_path: "subject.attributes.authenticated".to_string(),
                            operator: ConditionOperator::Equal,
                            value: AttributeValue::Boolean(true),
                        },
                    ],
                },
            ],
            combining_algorithm: CombiningAlgorithm::DenyUnlessPermit,
            priority: 100,
        };
        
        self.add_policy(device_data_policy);
        
        // Admin policy
        let admin_policy = Policy {
            id: "policy-admin".to_string(),
            name: "Administrator Access".to_string(),
            description: Some("Allow admins full access".to_string()),
            target: PolicyTarget {
                subjects: Some(SubjectMatch {
                    types: None,
                    ids: None,
                    roles: Some(vec!["admin".to_string()]),
                    attributes: None,
                }),
                objects: None,
                actions: None,
            },
            rules: vec![
                Rule {
                    id: "rule-admin-permit".to_string(),
                    effect: RuleEffect::Permit,
                    conditions: vec![],
                },
            ],
            combining_algorithm: CombiningAlgorithm::PermitOverrides,
            priority: 1000,
        };
        
        self.add_policy(admin_policy);
    }
    
    pub fn add_policy(&mut self, policy: Policy) {
        self.policies.insert(policy.id.clone(), policy);
    }
    
    pub fn remove_policy(&mut self, policy_id: &str) -> Option<Policy> {
        self.policies.remove(policy_id)
    }
    
    pub fn get_policy(&self, policy_id: &str) -> Option<&Policy> {
        self.policies.get(policy_id)
    }
    
    /// Evaluate access request
    pub fn evaluate(&self, request: &AccessRequest) -> Result<AccessDecision, AccessError> {
        // Collect applicable policies
        let mut applicable_policies: Vec<&Policy> = self.policies
            .values()
            .filter(|p| self.policy_applies(p, request))
            .collect();
        
        // Sort by priority (higher first)
        applicable_policies.sort_by(|a, b| b.priority.cmp(&a.priority));
        
        if applicable_policies.is_empty() {
            return Ok(AccessDecision::NotApplicable);
        }
        
        // Evaluate each policy
        let mut decisions = Vec::new();
        for policy in applicable_policies {
            let decision = self.evaluate_policy(policy, request)?;
            decisions.push((policy.combining_algorithm, decision));
        }
        
        // Combine decisions using deny-overrides algorithm
        Ok(self.combine_decisions(&decisions, CombiningAlgorithm::DenyOverrides))
    }
    
    fn policy_applies(&self, policy: &Policy, request: &AccessRequest) -> bool {
        let target = &policy.target;
        
        // Check subject match
        if let Some(ref subject_match) = target.subjects {
            if !self.subject_matches(subject_match, &request.subject) {
                return false;
            }
        }
        
        // Check object match
        if let Some(ref object_match) = target.objects {
            if !self.object_matches(object_match, &request.object) {
                return false;
            }
        }
        
        // Check action match
        if let Some(ref actions) = target.actions {
            if !actions.contains(&request.action) {
                return false;
            }
        }
        
        true
    }
    
    fn subject_matches(&self, match_spec: &SubjectMatch, subject: &Subject) -> bool {
        // Check type
        if let Some(ref types) = match_spec.types {
            if !types.contains(&subject.entity_type) {
                return false;
            }
        }
        
        // Check ID
        if let Some(ref ids) = match_spec.ids {
            if !ids.contains(&subject.id) {
                return false;
            }
        }
        
        // Check roles
        if let Some(ref roles) = match_spec.roles {
            if !roles.iter().any(|r| subject.roles.contains(r)) {
                return false;
            }
        }
        
        // Check attributes
        if let Some(ref conditions) = match_spec.attributes {
            for condition in conditions {
                if let Some(value) = subject.attributes.get(&condition.key) {
                    if !self.evaluate_condition(&condition.operator, value, &condition.value) {
                        return false;
                    }
                } else {
                    return false;
                }
            }
        }
        
        true
    }
    
    fn object_matches(&self, match_spec: &ObjectMatch, object: &Object) -> bool {
        // Check type
        if let Some(ref types) = match_spec.types {
            if !types.contains(&object.entity_type) {
                return false;
            }
        }
        
        // Check ID
        if let Some(ref ids) = match_spec.ids {
            if !ids.contains(&object.id) {
                return false;
            }
        }
        
        // Check attributes
        if let Some(ref conditions) = match_spec.attributes {
            for condition in conditions {
                if let Some(value) = object.attributes.get(&condition.key) {
                    if !self.evaluate_condition(&condition.operator, value, &condition.value) {
                        return false;
                    }
                } else {
                    return false;
                }
            }
        }
        
        true
    }
    
    fn evaluate_policy(&self, policy: &Policy, request: &AccessRequest) -> Result<AccessDecision, AccessError> {
        let mut rule_decisions = Vec::new();
        
        for rule in &policy.rules {
            let applies = rule.conditions.iter().all(|c| {
                self.evaluate_rule_condition(c, request)
            });
            
            if applies {
                let decision = match rule.effect {
                    RuleEffect::Permit => AccessDecision::Permit,
                    RuleEffect::Deny => AccessDecision::Deny,
                };
                rule_decisions.push(decision);
            }
        }
        
        if rule_decisions.is_empty() {
            return Ok(AccessDecision::NotApplicable);
        }
        
        // Combine using policy's algorithm
        Ok(self.combine_decisions(
            &rule_decisions.iter().map(|d| (policy.combining_algorithm, d.clone())).collect::<Vec<_>>(),
            policy.combining_algorithm
        ))
    }
    
    fn evaluate_rule_condition(&self, condition: &Condition, request: &AccessRequest) -> bool {
        // Parse attribute path (e.g., "subject.attributes.department")
        let parts: Vec<&str> = condition.attribute_path.split('.').collect();
        
        let value = match parts.get(0) {
            Some(&"subject") => self.get_attribute_value(&parts[1..], &request.subject.attributes),
            Some(&"object") => self.get_attribute_value(&parts[1..], &request.object.attributes),
            Some(&"context") => self.get_attribute_value(&parts[1..], &request.context.attributes),
            _ => None,
        };
        
        if let Some(val) = value {
            self.evaluate_condition(&condition.operator, val, &condition.value)
        } else {
            false
        }
    }
    
    fn get_attribute_value<'a>(&self, path: &[&str], attrs: &'a HashMap<String, AttributeValue>) -> Option<&'a AttributeValue> {
        if path.len() == 1 {
            return attrs.get(path[0]);
        }
        
        if path.len() >= 2 && path[0] == "attributes" {
            return attrs.get(path[1]);
        }
        
        None
    }
    
    fn evaluate_condition(&self, operator: &ConditionOperator, actual: &AttributeValue, expected: &AttributeValue) -> bool {
        match operator {
            ConditionOperator::Equal => actual == expected,
            ConditionOperator::NotEqual => actual != expected,
            ConditionOperator::GreaterThan => {
                match (actual, expected) {
                    (AttributeValue::Integer(a), AttributeValue::Integer(b)) => a > b,
                    (AttributeValue::Float(a), AttributeValue::Float(b)) => a > b,
                    _ => false,
                }
            }
            ConditionOperator::LessThan => {
                match (actual, expected) {
                    (AttributeValue::Integer(a), AttributeValue::Integer(b)) => a < b,
                    (AttributeValue::Float(a), AttributeValue::Float(b)) => a < b,
                    _ => false,
                }
            }
            ConditionOperator::Contains => {
                match (actual, expected) {
                    (AttributeValue::String(a), AttributeValue::String(b)) => a.contains(b),
                    (AttributeValue::List(list), val) => list.contains(val),
                    (AttributeValue::Set(set), AttributeValue::String(s)) => set.contains(s),
                    _ => false,
                }
            }
            ConditionOperator::In => {
                match expected {
                    AttributeValue::List(list) => list.contains(actual),
                    AttributeValue::Set(set) => {
                        if let AttributeValue::String(s) = actual {
                            set.contains(s)
                        } else {
                            false
                        }
                    }
                    _ => false,
                }
            }
            _ => false,
        }
    }
    
    fn combine_decisions(&self, decisions: &[(CombiningAlgorithm, AccessDecision)], algorithm: CombiningAlgorithm) -> AccessDecision {
        let decisions: Vec<_> = decisions.iter().map(|(_, d)| d).collect();
        
        match algorithm {
            CombiningAlgorithm::DenyOverrides => {
                if decisions.iter().any(|d| **d == AccessDecision::Deny) {
                    AccessDecision::Deny
                } else if decisions.iter().any(|d| **d == AccessDecision::Permit) {
                    AccessDecision::Permit
                } else {
                    AccessDecision::NotApplicable
                }
            }
            CombiningAlgorithm::PermitOverrides => {
                if decisions.iter().any(|d| **d == AccessDecision::Permit) {
                    AccessDecision::Permit
                } else if decisions.iter().any(|d| **d == AccessDecision::Deny) {
                    AccessDecision::Deny
                } else {
                    AccessDecision::NotApplicable
                }
            }
            CombiningAlgorithm::FirstApplicable => {
                decisions.first().map(|d| (*d).clone()).unwrap_or(AccessDecision::NotApplicable)
            }
            CombiningAlgorithm::DenyUnlessPermit => {
                if decisions.iter().any(|d| **d == AccessDecision::Permit) {
                    AccessDecision::Permit
                } else {
                    AccessDecision::Deny
                }
            }
            CombiningAlgorithm::PermitUnlessDeny => {
                if decisions.iter().any(|d| **d == AccessDecision::Deny) {
                    AccessDecision::Deny
                } else {
                    AccessDecision::Permit
                }
            }
        }
    }
}

impl Default for AccessController {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    
    #[test]
    fn test_device_access() {
        let controller = AccessController::new();
        
        let mut subject_attrs = HashMap::new();
        subject_attrs.insert("authenticated".to_string(), AttributeValue::Boolean(true));
        
        let request = AccessRequest {
            subject: Subject {
                id: "device-001".to_string(),
                entity_type: SubjectType::Device,
                attributes: subject_attrs,
                roles: HashSet::new(),
            },
            object: Object {
                id: "sensor-data".to_string(),
                entity_type: ObjectType::Resource,
                attributes: HashMap::new(),
                owner: None,
            },
            action: "write".to_string(),
            context: Context {
                timestamp: chrono::Utc::now().timestamp(),
                location: None,
                network: None,
                attributes: HashMap::new(),
            },
        };
        
        let decision = controller.evaluate(&request).unwrap();
        assert_eq!(decision, AccessDecision::Permit);
    }
    
    #[test]
    fn test_admin_access() {
        let controller = AccessController::new();
        
        let mut roles = HashSet::new();
        roles.insert("admin".to_string());
        
        let request = AccessRequest {
            subject: Subject {
                id: "admin-001".to_string(),
                entity_type: SubjectType::User,
                attributes: HashMap::new(),
                roles,
            },
            object: Object {
                id: "any-resource".to_string(),
                entity_type: ObjectType::Resource,
                attributes: HashMap::new(),
                owner: None,
            },
            action: "delete".to_string(),
            context: Context {
                timestamp: chrono::Utc::now().timestamp(),
                location: None,
                network: None,
                attributes: HashMap::new(),
            },
        };
        
        let decision = controller.evaluate(&request).unwrap();
        assert_eq!(decision, AccessDecision::Permit);
    }
}
