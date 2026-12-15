import { z } from 'zod';

export const resourceTypeSchema = z.enum(['BUILDING', 'ROOM', 'EQUIPMENT']);

export const resourceSchema = z.object({
  parentResourceId: z.number().int().positive().optional().nullable(),
  resourceType: resourceTypeSchema,
  resourceCode: z.string().trim().min(1).max(50),
  resourceName: z.string().trim().min(1).max(150),
  description: z.string().trim().max(1000).optional().nullable(),
  capacity: z.number().int().min(1).max(100000).optional().nullable(),
  locationDescription: z.string().trim().max(255).optional().nullable(),
  isAccessible: z.boolean().optional(),
  isActive: z.boolean().optional()
});

export const updateResourceSchema = resourceSchema.partial();

export const resourceQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  resourceType: resourceTypeSchema.optional(),
  parentResourceId: z.coerce.number().int().positive().optional(),
  buildingId: z.coerce.number().int().positive().optional(),
  capacityMin: z.coerce.number().int().min(1).optional(),
  capacityMax: z.coerce.number().int().min(1).optional(),
  feature: z.string().trim().max(100).optional(),
  featureValue: z.string().trim().max(255).optional(),
  isAccessible: z.coerce.boolean().optional(),
  isActive: z.coerce.boolean().optional(),
  availableFrom: z.coerce.date().optional(),
  availableTo: z.coerce.date().optional(),
  sortBy: z.enum(['resourceName', 'resourceCode', 'resourceType', 'createdAt']).default('resourceName'),
  sortDirection: z.enum(['asc', 'desc']).default('asc'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20)
});

export const resourceStatusSchema = z.object({ isActive: z.boolean() });

export const featureSchema = z.object({
  featureName: z.string().trim().min(1).max(100),
  featureValue: z.string().trim().max(255).optional().nullable()
});

export const operatingHoursSchema = z.object({
  hours: z.array(z.object({
    dayOfWeek: z.number().int().min(1).max(7),
    openTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).optional().nullable(),
    closeTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).optional().nullable(),
    isClosed: z.boolean().optional()
  })).max(7)
});

export const maintenanceSchema = z.object({
  startDateTime: z.coerce.date(),
  endDateTime: z.coerce.date(),
  reason: z.string().trim().min(1).max(500),
  status: z.enum(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).optional()
});

export const updateMaintenanceSchema = maintenanceSchema.partial();

export type ResourceInput = z.infer<typeof resourceSchema>;
export type UpdateResourceInput = z.infer<typeof updateResourceSchema>;
export type ResourceQuery = z.infer<typeof resourceQuerySchema>;
export type ResourceStatusInput = z.infer<typeof resourceStatusSchema>;
export type FeatureInput = z.infer<typeof featureSchema>;
export type OperatingHoursInput = z.infer<typeof operatingHoursSchema>;
export type MaintenanceInput = z.infer<typeof maintenanceSchema>;
export type UpdateMaintenanceInput = z.infer<typeof updateMaintenanceSchema>;
