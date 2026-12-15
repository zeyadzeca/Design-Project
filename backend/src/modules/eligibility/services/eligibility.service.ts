import { badRequest, forbidden, notFound } from '../../../shared/errors/AppError';
import { eligibilityRepository } from '../repositories/eligibility.repository';
import { EligibilityCheckInput, EligibilityRuleInput, UpdateEligibilityRuleInput } from '../dto/eligibility.dto';

export interface EligibilityResult {
  eligible: boolean;
  requiresApproval: boolean;
  reasons: string[];
  rules: Array<Record<string, unknown>>;
}

export class EligibilityService {
  async checkEligibility(input: EligibilityCheckInput): Promise<EligibilityResult> {
    const reasons: string[] = [];
    const rules = await eligibilityRepository.getRulesForResource(input.resourceId);
    const resource = await eligibilityRepository.getResource(input.resourceId);
    const user = await eligibilityRepository.getUser(input.userId!);

    if (!resource) reasons.push('Resource does not exist.');
    else if (!(resource as { IsActive?: boolean }).IsActive) reasons.push('Resource is inactive.');

    if (!user) reasons.push('User does not exist.');
    else if (!(user as { IsActive?: boolean }).IsActive) reasons.push('User account is inactive.');

    if (input.endDateTime <= input.startDateTime) {
      reasons.push('End date/time must be after start date/time.');
    }

    const now = new Date();
    const durationMinutes = (input.endDateTime.getTime() - input.startDateTime.getTime()) / 60000;
    let requiresApproval = false;

    for (const rule of rules as Array<Record<string, any>>) {
      requiresApproval = requiresApproval || Boolean(rule.RequiresApproval);

      if (rule.TrainingID && user) {
        const hasTraining = await eligibilityRepository.hasCurrentTraining(input.userId!, rule.TrainingID);
        if (!hasTraining) {
          reasons.push(`Required training "${rule.TrainingName || rule.TrainingCode || rule.TrainingID}" has not been completed or has expired.`);
        }
      }

      if (rule.MaxBookingMinutes && durationMinutes > rule.MaxBookingMinutes) {
        reasons.push(`Booking duration exceeds the ${rule.MaxBookingMinutes}-minute limit for "${rule.RuleName}".`);
      }

      if (rule.MinimumNoticeMinutes && input.startDateTime.getTime() < now.getTime() + rule.MinimumNoticeMinutes * 60000) {
        reasons.push(`Booking does not meet the ${rule.MinimumNoticeMinutes}-minute advance notice requirement for "${rule.RuleName}".`);
      }

      if (rule.MaximumAdvanceDays && input.startDateTime.getTime() > now.getTime() + rule.MaximumAdvanceDays * 86400000) {
        reasons.push(`Booking is beyond the ${rule.MaximumAdvanceDays}-day advance booking window for "${rule.RuleName}".`);
      }
    }

    return {
      eligible: reasons.length === 0,
      requiresApproval,
      reasons,
      rules
    };
  }

  async checkForRequest(input: EligibilityCheckInput, requesterId: number, requesterPermissions: string[]) {
    const targetUserId = input.userId ?? requesterId;
    if (targetUserId !== requesterId && !requesterPermissions.includes('users.view')) {
      throw forbidden('You can only check eligibility for your own account');
    }
    return this.checkEligibility({ ...input, userId: targetUserId });
  }

  async listRules(resourceId?: number) {
    return eligibilityRepository.listRules(resourceId);
  }

  async createRule(input: EligibilityRuleInput) {
    const resource = await eligibilityRepository.getResource(input.resourceId);
    if (!resource) throw notFound('Resource not found');
    const id = await eligibilityRepository.createRule(input);
    return eligibilityRepository.listRules().then((rules) => rules.find((rule: any) => rule.EligibilityRuleID === id));
  }

  async updateRule(ruleId: number, input: UpdateEligibilityRuleInput) {
    if (Object.keys(input).length === 0) throw badRequest('No rule fields provided');
    await eligibilityRepository.updateRule(ruleId, input);
    const rules = await eligibilityRepository.listRules();
    const rule = rules.find((item: any) => item.EligibilityRuleID === ruleId);
    if (!rule) throw notFound('Eligibility rule not found');
    return rule;
  }
}

export const eligibilityService = new EligibilityService();
