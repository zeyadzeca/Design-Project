import { z } from 'zod';

export const availabilityQuerySchema = z.object({
  resourceId: z.coerce.number().int().positive(),
  startDateTime: z.coerce.date(),
  endDateTime: z.coerce.date()
});

export const createReservationSchema = z.object({
  resourceId: z.coerce.number().int().positive(),
  startDateTime: z.coerce.date(),
  endDateTime: z.coerce.date(),
  purpose: z.string().trim().max(500).optional().nullable(),
  attendeeCount: z.number().int().min(1).max(1000).default(1),
  idempotencyKey: z.string().trim().max(100).optional().nullable()
}).refine((data) => data.endDateTime > data.startDateTime, {
  message: 'End date/time must be after start date/time',
  path: ['endDateTime']
});

export const updateReservationSchema = z.object({
  startDateTime: z.coerce.date().optional(),
  endDateTime: z.coerce.date().optional(),
  purpose: z.string().trim().max(500).optional().nullable(),
  attendeeCount: z.number().int().min(1).max(1000).optional()
});

export const cancelReservationSchema = z.object({
  reason: z.string().trim().max(500).optional().nullable()
});

export const reservationQuerySchema = z.object({
  status: z.string().trim().max(30).optional(),
  resourceId: z.coerce.number().int().positive().optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20)
});

export const checkInSchema = z.object({
  reservationId: z.number().int().positive().optional(),
  qrToken: z.string().trim().max(255).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable()
});

export type AvailabilityQuery = z.infer<typeof availabilityQuerySchema>;
export type CreateReservationInput = z.infer<typeof createReservationSchema>;
export type UpdateReservationInput = z.infer<typeof updateReservationSchema>;
export type CancelReservationInput = z.infer<typeof cancelReservationSchema>;
export type ReservationQuery = z.infer<typeof reservationQuerySchema>;
export type CheckInInput = z.infer<typeof checkInSchema>;
