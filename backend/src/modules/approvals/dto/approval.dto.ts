import { z } from 'zod';

export const approvalDecisionSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  comments: z.string().trim().max(1000).optional().nullable()
})
  .refine((d) => d.decision !== 'REJECTED' || (d.comments && d.comments.length >= 3), {
    path: ['comments'],
    message: 'A rejection reason is required'
  });

export const pendingApprovalsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20)
});
export const approvalHistoryQuerySchema = pendingApprovalsQuerySchema;
export type ApprovalDecisionInput = z.infer<typeof approvalDecisionSchema>;
export type PendingApprovalsQuery = z.infer<typeof pendingApprovalsQuerySchema>;
export type ApprovalHistoryQuery = z.infer<typeof approvalHistoryQuerySchema>;
