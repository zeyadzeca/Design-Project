import { z } from 'zod';

export const trainingSchema = z.object({
  trainingCode: z.string().trim().min(1).max(50),
  trainingName: z.string().trim().min(1).max(150),
  description: z.string().trim().max(500).optional().nullable(),
  validityMonths: z.number().int().positive().max(120).optional().nullable(),
  isActive: z.boolean().optional()
});

export const updateTrainingSchema = trainingSchema.partial();

export const assignTrainingSchema = z.object({
  trainingId: z.number().int().positive(),
  completedAt: z.coerce.date().optional(),
  expiresAt: z.coerce.date().optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable()
});

export const listTrainingsQuerySchema = z.object({
  includeInactive: z.coerce.boolean().optional(),
  search: z.string().trim().max(100).optional()
});

export type TrainingInput = z.infer<typeof trainingSchema>;
export type UpdateTrainingInput = z.infer<typeof updateTrainingSchema>;
export type AssignTrainingInput = z.infer<typeof assignTrainingSchema>;
export type ListTrainingsQuery = z.infer<typeof listTrainingsQuerySchema>;
