import { database } from '../../../database/DatabaseManager(SingletonDesignPattern)';
import { UserSummary } from '../../auth/entities/user.entity';
import { ListUsersQuery, UpdateUserInput } from '../dto/user.dto';

export interface UserListItem extends Omit<UserSummary, 'Roles' | 'Permissions'> {
  Roles: string;
}

export class UserManagementRepository {
  async list(query: ListUsersQuery): Promise<{ rows: UserListItem[]; total: number }> {
    const offset = (query.page - 1) * query.pageSize;
    const search = query.search ? `%${query.search}%` : null;

    const rows = await database.query<UserListItem>(
      `SELECT u.UserID, u.FirstName, u.LastName, u.Email, u.PhoneNumber, u.IsActive, u.IsEmailVerified,
              u.CreatedAt, u.UpdatedAt,
              STRING_AGG(r.RoleName, ', ') AS Roles
       FROM Users u
       LEFT JOIN UserRoles ur ON ur.UserID = u.UserID
       LEFT JOIN Roles r ON r.RoleID = ur.RoleID
       WHERE (@search IS NULL OR u.FirstName LIKE @search OR u.LastName LIKE @search OR u.Email LIKE @search)
       GROUP BY u.UserID, u.FirstName, u.LastName, u.Email, u.PhoneNumber, u.IsActive, u.IsEmailVerified, u.CreatedAt, u.UpdatedAt
       ORDER BY u.LastName, u.FirstName
       OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
      { search, offset, pageSize: query.pageSize }
    );

    const totalRows = await database.query<{ Total: number }>(
      `SELECT COUNT(*) AS Total
       FROM Users u
       WHERE (@search IS NULL OR u.FirstName LIKE @search OR u.LastName LIKE @search OR u.Email LIKE @search)`,
      { search }
    );

    return { rows, total: totalRows[0]?.Total || 0 };
  }

  async getById(userId: number): Promise<UserSummary | null> {
    const users = await database.query<Omit<UserSummary, 'Roles' | 'Permissions'> & { Roles: string | null }>(
      `SELECT u.UserID, u.FirstName, u.LastName, u.Email, u.PhoneNumber, u.IsActive, u.IsEmailVerified, u.CreatedAt, u.UpdatedAt,
              STRING_AGG(r.RoleName, ', ') AS Roles
       FROM Users u
       LEFT JOIN UserRoles ur ON ur.UserID = u.UserID
       LEFT JOIN Roles r ON r.RoleID = ur.RoleID
       WHERE u.UserID = @userId
       GROUP BY u.UserID, u.FirstName, u.LastName, u.Email, u.PhoneNumber, u.IsActive, u.IsEmailVerified, u.CreatedAt, u.UpdatedAt`,
      { userId }
    );
    const user = users[0];
    if (!user) return null;

    const permissions = await database.query<{ PermissionKey: string }>(
      `SELECT DISTINCT p.PermissionKey
       FROM UserRoles ur
       JOIN RolePermissions rp ON rp.RoleID = ur.RoleID
       JOIN Permissions p ON p.PermissionID = rp.PermissionID
       WHERE ur.UserID = @userId`,
      { userId }
    );

    return {
      ...user,
      Roles: user.Roles ? user.Roles.split(', ') : [],
      Permissions: permissions.map((row) => row.PermissionKey)
    };
  }

  async update(userId: number, input: UpdateUserInput): Promise<void> {
    await database.query(
      `UPDATE Users
       SET FirstName = COALESCE(@firstName, FirstName),
           LastName = COALESCE(@lastName, LastName),
           Email = COALESCE(@email, Email),
           PhoneNumber = CASE WHEN @phoneProvided = 1 THEN @phoneNumber ELSE PhoneNumber END,
           UpdatedAt = SYSUTCDATETIME()
       WHERE UserID = @userId`,
      {
        userId,
        firstName: input.firstName || null,
        lastName: input.lastName || null,
        email: input.email?.toLowerCase() || null,
        phoneProvided: input.phoneNumber === undefined ? 0 : 1,
        phoneNumber: input.phoneNumber ?? null
      }
    );
  }

  async setActive(userId: number, isActive: boolean): Promise<void> {
    await database.query(
      'UPDATE Users SET IsActive = @isActive, UpdatedAt = SYSUTCDATETIME() WHERE UserID = @userId',
      { userId, isActive }
    );
  }

  async replaceRoles(userId: number, roleIds: number[], assignedBy: number): Promise<void> {
    await database.transaction(async (request, createRequest) => {
      request.input('userId', userId);
      request.input('assignedBy', assignedBy);
      await request.query('DELETE FROM UserRoles WHERE UserID = @userId');
      for (const roleId of roleIds) {
        const roleRequest = createRequest();
        roleRequest.input('userId', userId);
        roleRequest.input('roleId', roleId);
        roleRequest.input('assignedBy', assignedBy);
        await roleRequest.query('INSERT INTO UserRoles (UserID, RoleID, AssignedBy) VALUES (@userId, @roleId, @assignedBy)');
      }
    });
  }

  async listRoles(): Promise<{ RoleID: number; RoleName: string; Description: string | null }[]> {
    return database.query('SELECT RoleID, RoleName, Description FROM Roles ORDER BY RoleID');
  }
}

export const userManagementRepository = new UserManagementRepository();
