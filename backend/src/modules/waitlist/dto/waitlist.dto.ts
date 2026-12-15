import { z } from 'zod';

export const joinWaitlistSchema = z.object({
  resourceId: z.coerce.number().int().positive(),
  startDateTime: z.coerce.date(),
  endDateTime: z.coerce.date()
});

export const respondWaitlistSchema = z.object({
  decision: z.enum(['ACCEPTED', 'DECLINED'])
});

export const waitlistQuerySchema = z.object({
  status: z.string().trim().max(30).optional()
});

export type JoinWaitlistInput = z.infer<typeof joinWaitlistSchema>;
export type RespondWaitlistInput = z.infer<typeof respondWaitlistSchema>;
export type WaitlistQuery = z.infer<typeof waitlistQuerySchema>;
