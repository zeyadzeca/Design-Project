import { z } from 'zod';

export const eligibilityCheckSchema = z.object({
  userId: z.number().int().positive().optional(),
  resourceId: z.number().int().positive(),
  startDateTime: z.coerce.date(),
  endDateTime: z.coerce.date(),
  attendeeCount: z.number().int().min(1).max(1000).optional()
});

export const eligibilityRuleSchema = z.object({
  resourceId: z.number().int().positive(),
  trainingId: z.number().int().positive().optional().nullable(),
  maxBookingMinutes: z.number().int().positive().max(100000).optional().nullable(),
  minimumNoticeMinutes: z.number().int().min(0).max(100000).optional().nullable(),
  maximumAdvanceDays: z.number().int().min(1).max(3650).optional().nullable(),
  requiresApproval: z.boolean().optional(),
  ruleName: z.string().trim().min(1).max(150),
  description: z.string().trim().max(500).optional().nullable(),
  isActive: z.boolean().optional()
});

export const updateEligibilityRuleSchema = eligibilityRuleSchema.partial();

export type EligibilityCheckInput = z.infer<typeof eligibilityCheckSchema>;
export type EligibilityRuleInput = z.infer<typeof eligibilityRuleSchema>;
export type UpdateEligibilityRuleInput = z.infer<typeof updateEligibilityRuleSchema>;
