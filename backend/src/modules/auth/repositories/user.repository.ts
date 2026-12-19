import { database, QueryParam } from '../../../database/DatabaseManager(SingletonDesignPattern)';
import { UserRecord } from '../entities/user.entity';

export class UserRepository {
  async findByEmail(email: string): Promise<UserRecord | null> {
    const rows = await database.query<UserRecord>(
      'SELECT TOP 1 * FROM Users WHERE Email = @email',
      { email }
    );
    return rows[0] || null;
  }

  async findById(userId: number): Promise<UserRecord | null> {
    const rows = await database.query<UserRecord>(
      'SELECT TOP 1 * FROM Users WHERE UserID = @userId',
      { userId }
    );
    return rows[0] || null;
  }

  async create(input: {
    firstName: string;
    lastName: string;
    email: string;
    passwordHash: string;
    phoneNumber?: string | null;
  }): Promise<number> {
    const rows = await database.query<{ UserID: number }>(
      `INSERT INTO Users (FirstName, LastName, Email, PasswordHash, PhoneNumber, IsActive, IsEmailVerified)
       OUTPUT INSERTED.UserID
       VALUES (@firstName, @lastName, @email, @passwordHash, @phoneNumber, 1, 0)`,
      {
        firstName: input.firstName,
        lastName: input.lastName,
        email: input.email,
        passwordHash: input.passwordHash,
        phoneNumber: input.phoneNumber || null
      }
    );
    return rows[0].UserID;
  }

  async updateProfile(userId: number, input: { firstName?: string; lastName?: string; phoneNumber?: string | null }): Promise<void> {
    await database.query(
      `UPDATE Users
       SET FirstName = COALESCE(@firstName, FirstName),
           LastName = COALESCE(@lastName, LastName),
           PhoneNumber = CASE WHEN @phoneProvided = 1 THEN @phoneNumber ELSE PhoneNumber END,
           UpdatedAt = SYSUTCDATETIME()
       WHERE UserID = @userId`,
      {
        userId,
        firstName: input.firstName || null,
        lastName: input.lastName || null,
        phoneProvided: input.phoneNumber === undefined ? 0 : 1,
        phoneNumber: input.phoneNumber ?? null
      } as Record<string, QueryParam>
    );
  }

  async getRoleIdByName(roleName: string): Promise<number | null> {
    const rows = await database.query<{ RoleID: number }>(
      'SELECT TOP 1 RoleID FROM Roles WHERE RoleName = @roleName',
      { roleName }
    );
    return rows[0]?.RoleID ?? null;
  }

  async assignRole(userId: number, roleId: number, assignedBy?: number): Promise<void> {
    await database.query(
      `IF NOT EXISTS (SELECT 1 FROM UserRoles WHERE UserID = @userId AND RoleID = @roleId)
       INSERT INTO UserRoles (UserID, RoleID, AssignedBy) VALUES (@userId, @roleId, @assignedBy)`,
      { userId, roleId, assignedBy: assignedBy ?? null }
    );
  }

  async getAuthContext(userId: number) {
    return database.query<{ RoleName: string; PermissionKey: string }>(
      `SELECT DISTINCT r.RoleName, p.PermissionKey
       FROM UserRoles ur
       JOIN Roles r ON r.RoleID = ur.RoleID
       LEFT JOIN RolePermissions rp ON rp.RoleID = r.RoleID
       LEFT JOIN Permissions p ON p.PermissionID = rp.PermissionID
       WHERE ur.UserID = @userId`,
      { userId }
    );
  }
}

export const userRepository = new UserRepository();
