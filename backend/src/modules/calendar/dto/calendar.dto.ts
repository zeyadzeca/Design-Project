import { z } from 'zod';

const MAX_RANGE_DAYS = 366;

export const providerCodeSchema = z.string().trim().min(1).max(30).transform((value) => value.toUpperCase());

const rangeFields = {
  from: z.coerce.date(),
  to: z.coerce.date()
};

const validRange = (value: { from: Date; to: Date }) =>
  value.to > value.from && value.to.getTime() - value.from.getTime() <= MAX_RANGE_DAYS * 86_400_000;
const rangeMessage = { message: `"to" must be after "from" and the range at most ${MAX_RANGE_DAYS} days` };

export const calendarEventsQuerySchema = z.object({
  ...rangeFields,
  resourceId: z.coerce.number().int().positive().optional(),
  userId: z.coerce.number().int().positive().optional()
}).refine(validRange, rangeMessage);

export const calendarExportQuerySchema = z.object({
  ...rangeFields,
  resourceId: z.coerce.number().int().positive().optional(),
  userId: z.coerce.number().int().positive().optional(),
  provider: providerCodeSchema.default('ICAL')
}).refine(validRange, rangeMessage);

export const calendarImportSchema = z.object({
  provider: providerCodeSchema.default('ICAL'),
  payload: z.union([z.string().min(2).max(900_000), z.record(z.unknown())])
});

export const reportRangeQuerySchema = z.object({
  ...rangeFields,
  resourceId: z.coerce.number().int().positive().optional()
}).refine(validRange, rangeMessage);

export const mostBookedQuerySchema = z.object({
  ...rangeFields,
  limit: z.coerce.number().int().min(1).max(20).default(5)
}).refine(validRange, rangeMessage);

export const snapshotBodySchema = z.object(rangeFields).refine(validRange, rangeMessage);

export type CalendarEventsQuery = z.infer<typeof calendarEventsQuerySchema>;
export type CalendarExportQuery = z.infer<typeof calendarExportQuerySchema>;
export type CalendarImportInput = z.infer<typeof calendarImportSchema>;
export type ReportRangeQuery = z.infer<typeof reportRangeQuerySchema>;
export type MostBookedQuery = z.infer<typeof mostBookedQuerySchema>;
export type SnapshotBody = z.infer<typeof snapshotBodySchema>;