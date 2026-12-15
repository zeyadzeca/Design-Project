import { z } from 'zod';

export const updateUserSchema = z.object({
  firstName: z.string().trim().min(1).max(80).optional(),
  lastName: z.string().trim().min(1).max(80).optional(),
  email: z.string().trim().email().max(255).optional(),
  phoneNumber: z.string().trim().max(30).optional().nullable()
});

export const userStatusSchema = z.object({
  isActive: z.boolean()
});

export const userRolesSchema = z.object({
  roleIds: z.array(z.number().int().positive()).min(1)
});

export const listUsersQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20)
});

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type UserStatusInput = z.infer<typeof userStatusSchema>;
export type UserRolesInput = z.infer<typeof userRolesSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
