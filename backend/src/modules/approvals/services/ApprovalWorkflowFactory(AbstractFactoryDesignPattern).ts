import { ApprovalChain, createApprovalChain, createLaboratoryApprovalChain } from './ApprovalHandler(ChainOfResponsibilityDesignPattern)';

export type ApprovalStepKind = 'ACADEMIC' | 'SAFETY' | 'ADMINISTRATIVE';

export interface ApprovalStepPlan {
  roleName: string;
  kind: ApprovalStepKind;
}

export interface ApprovalStepPlanner {
  plan(requesterRoles: string[]): ApprovalStepPlan[];
}

export interface ApprovalWorkflowFactory {
  readonly name: string;
  readonly alwaysRequiresApproval: boolean;
  createStepPlanner(): ApprovalStepPlanner;
  createChain(): ApprovalChain;
}

class StandardStepPlanner implements ApprovalStepPlanner {
  plan(requesterRoles: string[]): ApprovalStepPlan[] {
    if (requesterRoles.includes('ADMIN')) return [];
    if (requesterRoles.includes('FACULTY')) {
      return [{ roleName: 'ADMIN', kind: 'ADMINISTRATIVE' }];
    }
    return [
      { roleName: 'FACULTY', kind: 'ACADEMIC' },
      { roleName: 'ADMIN', kind: 'ADMINISTRATIVE' }
    ];
  }
}

class LaboratoryStepPlanner implements ApprovalStepPlanner {
  plan(requesterRoles: string[]): ApprovalStepPlan[] {
    if (requesterRoles.includes('ADMIN')) return [];
    const steps: ApprovalStepPlan[] = [];
    if (!requesterRoles.includes('FACULTY')) {
      steps.push({ roleName: 'FACULTY', kind: 'ACADEMIC' });
    }
    steps.push({ roleName: 'STAFF', kind: 'SAFETY' });
    steps.push({ roleName: 'ADMIN', kind: 'ADMINISTRATIVE' });
    return steps;
  }
}

export class StandardApprovalWorkflowFactory implements ApprovalWorkflowFactory {
  readonly name = 'STANDARD';
  readonly alwaysRequiresApproval = false;
  createStepPlanner(): ApprovalStepPlanner { return new StandardStepPlanner(); }
  createChain(): ApprovalChain { return createApprovalChain(); }
}

export class LaboratoryApprovalWorkflowFactory implements ApprovalWorkflowFactory {
  readonly name = 'LABORATORY';
  readonly alwaysRequiresApproval = true;
  createStepPlanner(): ApprovalStepPlanner { return new LaboratoryStepPlanner(); }
  createChain(): ApprovalChain { return createLaboratoryApprovalChain(); }
}

interface ResourceLike {
  ResourceCode?: string | null;
  ResourceName?: string | null;
  features?: Array<{ FeatureName: string; FeatureValue?: string | null }>;
}

const LAB_FEATURE = 'LAB_SAFETY_APPROVAL';
const LAB_NAME_PATTERN = /\blab(oratory|oratories|s)?\b/i;

function isLaboratoryResource(resource?: ResourceLike | null): boolean {
  if (!resource) return false;
  const flagged = (resource.features || []).some(
    (f) => f.FeatureName === LAB_FEATURE && String(f.FeatureValue ?? 'true').toLowerCase() !== 'false'
  );
  if (flagged) return true;
  return LAB_NAME_PATTERN.test(`${resource.ResourceName ?? ''} ${resource.ResourceCode ?? ''}`);
}

export function getApprovalWorkflowFactory(
  resource?: ResourceLike | null,
  parent?: ResourceLike | null
): ApprovalWorkflowFactory {
  if (isLaboratoryResource(resource) || isLaboratoryResource(parent)) {
    return new LaboratoryApprovalWorkflowFactory();
  }
  return new StandardApprovalWorkflowFactory();
}

export function approvalStepLabel(roleName?: string | null): string {
  switch (roleName) {
    case 'FACULTY': return 'Faculty review';
    case 'STAFF': return 'Laboratory safety approval';
    case 'ADMIN': return 'Administrative approval';
    default: return 'Approval';
  }
}