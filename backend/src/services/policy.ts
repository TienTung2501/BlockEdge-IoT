/**
 * Policy Service
 * 
 * Implements HoBAC (Higher-order Attribute Based Access Control)
 * - Policy CRUD operations
 * - Access evaluation
 * - Policy inheritance and composition
 */

import { prisma } from '../lib/prisma';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';
import { registerPolicyOnChain, evaluateAccessOnChain } from './blockchain';

// ============================================================================
// INTERFACES
// ============================================================================

export interface PolicyCondition {
  attributeId: string;
  operator: 'eq' | 'ne' | 'gt' | 'lt' | 'gte' | 'lte' | 'contains' | 'in';
  value: string | number | boolean | string[];
}

export interface PolicyRule {
  ruleId: string;
  subjectConditions: PolicyCondition[];
  objectConditions: PolicyCondition[];
  contextConditions: PolicyCondition[];
  actions: string[];
  effect: 'permit' | 'deny';
  priority: number;
}

export interface PolicyDefinition {
  name: string;
  description?: string;
  rules: PolicyRule[];
  combiningAlgorithm: 'deny-overrides' | 'permit-overrides' | 'first-applicable';
  parentPolicyId?: string;
  validFrom?: Date;
  validUntil?: Date;
}

export interface AccessRequest {
  subjectId: string;
  subjectType: 'user' | 'device' | 'service';
  subjectAttributes: Record<string, any>;
  objectId: string;
  objectType: 'device' | 'data' | 'command' | 'policy';
  objectAttributes: Record<string, any>;
  action: string;
  context: Record<string, any>;
}

export interface AccessDecision {
  decision: 'PERMIT' | 'DENY' | 'NOT_APPLICABLE' | 'INDETERMINATE' | 'permit' | 'deny' | 'not-applicable' | 'indeterminate';
  matchedPolicyId?: string | null;
  matchedRuleId?: string;
  reason?: string;
  obligations?: any[];
  evaluatedAt?: Date;
}

// ============================================================================
// POLICY CRUD
// ============================================================================

/**
 * Create a new access policy
 */
export async function createPolicy(
  definition: PolicyDefinition,
  createdBy?: string
): Promise<any> {
  // Validate policy structure
  validatePolicy(definition);

  // Check for name uniqueness
  const existing = await prisma.accessPolicy.findFirst({
    where: { name: definition.name },
  });

  if (existing) {
    throw new AppError('Policy with this name already exists', 409);
  }

  // Create policy
  const policy = await prisma.accessPolicy.create({
    data: {
      name: definition.name,
      description: definition.description,
      policy: definition as any,
      combiningAlgorithm: definition.combiningAlgorithm,
      priority: definition.rules.reduce((max, r) => Math.max(max, r.priority), 0),
      isActive: true,
    },
  });

  // Register on blockchain if enabled
  if (process.env.BLOCKCHAIN_ENABLED === 'true') {
    try {
      await registerPolicyOnChain({
        id: policy.id,
        name: policy.name,
        policy: definition,
        validFrom: definition.validFrom,
        validUntil: definition.validUntil,
      });
    } catch (error) {
      logger.warn('Failed to register policy on blockchain:', error);
    }
  }

  // Audit log
  await prisma.auditLog.create({
    data: {
      action: 'POLICY_CREATED',
      resourceType: 'POLICY',
      resourceId: policy.id,
      userId: createdBy,
      details: { policyName: policy.name },
    },
  });

  logger.info(`Policy created: ${policy.name}`);

  return policy;
}

/**
 * Get policy by ID
 */
export async function getPolicyById(id: string): Promise<any> {
  const policy = await prisma.accessPolicy.findUnique({
    where: { id },
  });

  if (!policy) {
    throw new AppError('Policy not found', 404);
  }

  return policy;
}

/**
 * List all policies
 */
export async function listPolicies(options: {
  isActive?: boolean;
  page?: number;
  limit?: number;
}): Promise<{ policies: any[]; total: number }> {
  const { isActive, page = 1, limit = 20 } = options;
  const skip = (page - 1) * limit;

  const where: any = {};
  if (isActive !== undefined) {
    where.isActive = isActive;
  }

  const [policies, total] = await Promise.all([
    prisma.accessPolicy.findMany({
      where,
      skip,
      take: limit,
      orderBy: { priority: 'desc' },
    }),
    prisma.accessPolicy.count({ where }),
  ]);

  return { policies, total };
}

/**
 * Update policy
 */
export async function updatePolicy(
  id: string,
  updates: Partial<PolicyDefinition>,
  updatedBy?: string
): Promise<any> {
  const existing = await prisma.accessPolicy.findUnique({
    where: { id },
  });

  if (!existing) {
    throw new AppError('Policy not found', 404);
  }

  // Merge with existing policy
  const currentPolicy = existing.policy as unknown as PolicyDefinition;
  const mergedPolicy = {
    ...currentPolicy,
    ...updates,
    rules: updates.rules || currentPolicy.rules,
  };

  // Validate merged policy
  validatePolicy(mergedPolicy);

  const updated = await prisma.accessPolicy.update({
    where: { id },
    data: {
      name: updates.name || existing.name,
      description: updates.description || existing.description,
      policy: mergedPolicy as any,
      combiningAlgorithm: updates.combiningAlgorithm || existing.combiningAlgorithm,
      priority: mergedPolicy.rules.reduce((max, r) => Math.max(max, r.priority), 0),
      updatedAt: new Date(),
    },
  });

  // Audit log
  await prisma.auditLog.create({
    data: {
      action: 'POLICY_UPDATED',
      resourceType: 'POLICY',
      resourceId: id,
      userId: updatedBy,
      details: { changes: Object.keys(updates) },
    },
  });

  logger.info(`Policy updated: ${updated.name}`);

  return updated;
}

/**
 * Delete policy
 */
export async function deletePolicy(id: string, deletedBy?: string): Promise<void> {
  const policy = await prisma.accessPolicy.findUnique({
    where: { id },
  });

  if (!policy) {
    throw new AppError('Policy not found', 404);
  }

  await prisma.accessPolicy.delete({
    where: { id },
  });

  // Audit log
  await prisma.auditLog.create({
    data: {
      action: 'POLICY_DELETED',
      resourceType: 'POLICY',
      resourceId: id,
      userId: deletedBy,
      details: { policyName: policy.name },
    },
  });

  logger.info(`Policy deleted: ${policy.name}`);
}

/**
 * Activate/Deactivate policy
 */
export async function setActivation(
  id: string,
  isActive: boolean,
  updatedBy?: string
): Promise<any> {
  const policy = await prisma.accessPolicy.findUnique({
    where: { id },
  });

  if (!policy) {
    throw new AppError('Policy not found', 404);
  }

  const updated = await prisma.accessPolicy.update({
    where: { id },
    data: { isActive, updatedAt: new Date() },
  });

  logger.info(`Policy ${isActive ? 'activated' : 'deactivated'}: ${policy.name}`);

  return updated;
}

// ============================================================================
// ACCESS EVALUATION
// ============================================================================

/**
 * Evaluate access request against policies
 */
export async function evaluateAccess(request: AccessRequest): Promise<AccessDecision> {
  const startTime = Date.now();

  // Get all active policies ordered by priority
  const policies = await prisma.accessPolicy.findMany({
    where: { isActive: true },
    orderBy: { priority: 'desc' },
  });

  if (policies.length === 0) {
    return {
      decision: 'not-applicable',
      reason: 'No active policies found',
    };
  }

  // Evaluate each policy
  let finalDecision: AccessDecision = {
    decision: 'not-applicable',
    reason: 'No matching policy found',
  };

  for (const policyRecord of policies) {
    const policy = policyRecord.policy as unknown as PolicyDefinition;
    const decision = evaluatePolicyRules(policy, request);

    if (decision.decision !== 'not-applicable') {
      // Apply combining algorithm
      switch (policy.combiningAlgorithm) {
        case 'deny-overrides':
          if (decision.decision === 'deny') {
            finalDecision = {
              ...decision,
              matchedPolicyId: policyRecord.id,
            };
            // Deny overrides - return immediately
            break;
          }
          if (decision.decision === 'permit' && finalDecision.decision === 'not-applicable') {
            finalDecision = {
              ...decision,
              matchedPolicyId: policyRecord.id,
            };
          }
          continue;

        case 'permit-overrides':
          if (decision.decision === 'permit') {
            finalDecision = {
              ...decision,
              matchedPolicyId: policyRecord.id,
            };
            break;
          }
          if (decision.decision === 'deny' && finalDecision.decision === 'not-applicable') {
            finalDecision = {
              ...decision,
              matchedPolicyId: policyRecord.id,
            };
          }
          continue;

        case 'first-applicable':
          finalDecision = {
            ...decision,
            matchedPolicyId: policyRecord.id,
          };
          break;
      }

      if (finalDecision.decision !== 'not-applicable') {
        break;
      }
    }
  }

  const evaluationTime = Date.now() - startTime;

  // Log evaluation for audit
  await prisma.auditLog.create({
    data: {
      action: 'ACCESS_EVALUATED',
      resourceType: request.objectType.toUpperCase(),
      resourceId: request.objectId,
      details: {
        subject: { id: request.subjectId, type: request.subjectType },
        action: request.action,
        decision: finalDecision.decision,
        matchedPolicy: finalDecision.matchedPolicyId,
        evaluationTimeMs: evaluationTime,
      },
    },
  });

  // Register on blockchain for audit trail
  if (process.env.BLOCKCHAIN_ENABLED === 'true') {
    evaluateAccessOnChain({
      subjectId: request.subjectId,
      objectId: request.objectId,
      action: request.action,
      context: request.context,
    }).catch(err => logger.warn('Blockchain audit failed:', err));
  }

  logger.debug(`Access evaluation completed in ${evaluationTime}ms`, {
    subject: request.subjectId,
    object: request.objectId,
    action: request.action,
    decision: finalDecision.decision,
  });

  return finalDecision;
}

/**
 * Dry run evaluation (for testing)
 */
export async function dryRunEvaluation(
  policyId: string,
  request: AccessRequest
): Promise<{ decision: AccessDecision; matchedRules: PolicyRule[] }> {
  const policyRecord = await prisma.accessPolicy.findUnique({
    where: { id: policyId },
  });

  if (!policyRecord) {
    throw new AppError('Policy not found', 404);
  }

  const policy = policyRecord.policy as unknown as PolicyDefinition;
  const matchedRules: PolicyRule[] = [];

  // Check each rule
  for (const rule of policy.rules) {
    const matches = evaluateRule(rule, request);
    if (matches) {
      matchedRules.push(rule);
    }
  }

  const decision = evaluatePolicyRules(policy, request);

  return { decision, matchedRules };
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Evaluate policy rules against request
 */
function evaluatePolicyRules(
  policy: PolicyDefinition,
  request: AccessRequest
): AccessDecision {
  // Sort rules by priority
  const sortedRules = [...policy.rules].sort((a, b) => b.priority - a.priority);

  for (const rule of sortedRules) {
    const matches = evaluateRule(rule, request);

    if (matches) {
      return {
        decision: rule.effect,
        matchedRuleId: rule.ruleId,
        reason: `Matched rule: ${rule.ruleId}`,
      };
    }
  }

  return {
    decision: 'not-applicable',
    reason: 'No matching rules',
  };
}

/**
 * Evaluate single rule
 */
function evaluateRule(rule: PolicyRule, request: AccessRequest): boolean {
  // Check action match
  if (!rule.actions.includes(request.action) && !rule.actions.includes('*')) {
    return false;
  }

  // Check subject conditions
  const subjectMatch = evaluateConditions(
    rule.subjectConditions,
    request.subjectAttributes
  );
  if (!subjectMatch) return false;

  // Check object conditions
  const objectMatch = evaluateConditions(
    rule.objectConditions,
    request.objectAttributes
  );
  if (!objectMatch) return false;

  // Check context conditions
  const contextMatch = evaluateConditions(
    rule.contextConditions,
    request.context
  );
  if (!contextMatch) return false;

  return true;
}

/**
 * Evaluate conditions against attributes
 */
function evaluateConditions(
  conditions: PolicyCondition[],
  attributes: Record<string, any>
): boolean {
  for (const condition of conditions) {
    const attrValue = attributes[condition.attributeId];

    if (attrValue === undefined) {
      return false;
    }

    const match = evaluateCondition(condition.operator, attrValue, condition.value);
    if (!match) return false;
  }

  return true;
}

/**
 * Evaluate single condition
 */
function evaluateCondition(
  operator: string,
  actual: any,
  expected: any
): boolean {
  switch (operator) {
    case 'eq':
      return actual === expected;
    case 'ne':
      return actual !== expected;
    case 'gt':
      return actual > expected;
    case 'lt':
      return actual < expected;
    case 'gte':
      return actual >= expected;
    case 'lte':
      return actual <= expected;
    case 'contains':
      return String(actual).includes(String(expected));
    case 'in':
      return Array.isArray(expected) && expected.includes(actual);
    default:
      return false;
  }
}

/**
 * Validate policy structure
 */
function validatePolicy(policy: PolicyDefinition): void {
  if (!policy.name || policy.name.length < 1) {
    throw new AppError('Policy name is required', 400);
  }

  if (!policy.rules || policy.rules.length === 0) {
    throw new AppError('Policy must have at least one rule', 400);
  }

  if (!['deny-overrides', 'permit-overrides', 'first-applicable'].includes(policy.combiningAlgorithm)) {
    throw new AppError('Invalid combining algorithm', 400);
  }

  for (const rule of policy.rules) {
    if (!rule.ruleId) {
      throw new AppError('Each rule must have a ruleId', 400);
    }
    if (!rule.actions || rule.actions.length === 0) {
      throw new AppError('Each rule must have at least one action', 400);
    }
    if (!['permit', 'deny'].includes(rule.effect)) {
      throw new AppError('Rule effect must be permit or deny', 400);
    }
  }
}

// ============================================================================
// ADDITIONAL METHODS
// ============================================================================

/**
 * Test a policy against a specific request (for dry-run)
 */
export async function testPolicy(
  policy: any,
  request: AccessRequest
): Promise<AccessDecision> {
  // Use the evaluateAccess logic but with the provided policy
  const decision = evaluateSinglePolicy(policy, request);
  return decision;
}

/**
 * Compute hash of policy for blockchain anchoring
 */
export function computePolicyHash(policy: any): string {
  const crypto = require('crypto');
  const policyString = JSON.stringify({
    name: policy.name,
    resourceType: policy.resourceType,
    action: policy.action,
    priority: policy.priority,
    rules: policy.rules,
    conditions: policy.conditions,
  });
  return crypto.createHash('sha256').update(policyString).digest('hex');
}

/**
 * Helper: Evaluate single policy against request
 */
function evaluateSinglePolicy(policy: any, request: AccessRequest): AccessDecision {
  // Check if policy applies to this resource type
  if (policy.resourceType !== request.objectType && policy.resourceType !== '*') {
    return {
      decision: 'NOT_APPLICABLE',
      matchedPolicyId: null,
      reason: 'Resource type mismatch',
      evaluatedAt: new Date(),
    };
  }

  // Check if policy applies to this action
  if (policy.action !== request.action && policy.action !== '*') {
    return {
      decision: 'NOT_APPLICABLE',
      matchedPolicyId: null,
      reason: 'Action mismatch',
      evaluatedAt: new Date(),
    };
  }

  // Check conditions
  if (policy.conditions) {
    const conditionsMet = checkConditions(policy.conditions, request);
    if (!conditionsMet) {
      return {
        decision: 'DENY',
        matchedPolicyId: policy.id,
        reason: 'Conditions not met',
        evaluatedAt: new Date(),
      };
    }
  }

  // Default effect based on policy rules or permit if no rules
  const effect = policy.rules?.[0]?.effect || 'permit';
  return {
    decision: effect === 'permit' ? 'PERMIT' : 'DENY',
    matchedPolicyId: policy.id,
    reason: `Policy ${policy.name} applied`,
    evaluatedAt: new Date(),
  };
}

/**
 * Helper: Check conditions against request
 */
function checkConditions(conditions: any, request: AccessRequest): boolean {
  // Check subject conditions
  if (conditions.subject) {
    // Simple attribute matching
    for (const [key, value] of Object.entries(conditions.subject)) {
      if (key === 'type' && value !== request.subjectType) {
        return false;
      }
    }
  }

  // Check object conditions
  if (conditions.object) {
    for (const [key, value] of Object.entries(conditions.object)) {
      if (key === 'type' && value !== request.objectType) {
        return false;
      }
    }
  }

  // Check environment/context conditions (time-based, location-based)
  if (conditions.environment && request.context) {
    // Time window check
    if (conditions.environment.timeWindow) {
      const now = new Date();
      const hour = now.getHours();
      const { start, end } = conditions.environment.timeWindow;
      if (hour < start || hour > end) {
        return false;
      }
    }
  }

  return true;
}

// ============================================================================
// EXPORT
// ============================================================================

export const policyService = {
  createPolicy,
  getPolicyById,
  listPolicies,
  updatePolicy,
  deletePolicy,
  setActivation,
  evaluateAccess,
  dryRunEvaluation,
  testPolicy,
  computePolicyHash,
};
