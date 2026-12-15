import { conflict, notFound } from '../../../shared/errors/AppError';
import { paginated } from '../../../shared/utils/response';
import { userManagementRepository } from '../repositories/user-management.repository';
import { ListUsersQuery, UpdateUserInput, UserRolesInput, UserStatusInput } from '../dto/user.dto';
import { Response } from 'express';

export class UserManagementService {
  async list(query: ListUsersQuery, res: Response) {
    const result = await userManagementRepository.list(query);
    paginated(res, result.rows, query.page, query.pageSize, result.total);
  }

  async getById(userId: number) {
    const user = await userManagementRepository.getById(userId);
    if (!user) throw notFound('User not found');
    return user;
  }

  async update(userId: number, input: UpdateUserInput) {
    await this.getById(userId);
    await userManagementRepository.update(userId, input);
    return this.getById(userId);
  }

  async setStatus(userId: number, input: UserStatusInput) {
    await this.getById(userId);
    await userManagementRepository.setActive(userId, input.isActive);
    return this.getById(userId);
  }

  async setRoles(userId: number, input: UserRolesInput, assignedBy: number) {
    await this.getById(userId);
    const roles = await userManagementRepository.listRoles();
    const validIds = new Set(roles.map((role) => role.RoleID));
    if (input.roleIds.some((roleId) => !validIds.has(roleId))) {
      throw conflict('One or more roles do not exist');
    }
    await userManagementRepository.replaceRoles(userId, input.roleIds, assignedBy);
    return this.getById(userId);
  }

  async listRoles() {
    return userManagementRepository.listRoles();
  }
}

export const userManagementService = new UserManagementService();
