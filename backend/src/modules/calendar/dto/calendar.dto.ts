import { z } from 'zod';

export const calendarEventsQuerySchema = z.object({
  from: z.coerce.date(),
  to: z.coerce.date(),
  resourceId: z.coerce.number().int().positive().optional(),
  userId: z.coerce.number().int().positive().optional()
});

export const calendarImportSchema = z.object({
  provider: z.string().trim().max(30).default('MOCK'),
  events: z.array(z.object({
    title: z.string().trim().min(1).max(255),
    start: z.coerce.date(),
    end: z.coerce.date(),
    resourceId: z.coerce.number().int().positive().optional().nullable(),
    userId: z.coerce.number().int().positive().optional().nullable()
  })).max(500)
});

export const utilizationQuerySchema = z.object({
  from: z.coerce.date(),
  to: z.coerce.date(),
  resourceId: z.coerce.number().int().positive().optional()
});

export type CalendarEventsQuery = z.infer<typeof calendarEventsQuerySchema>;
export type CalendarImportInput = z.infer<typeof calendarImportSchema>;
export type UtilizationQuery = z.infer<typeof utilizationQuerySchema>;
