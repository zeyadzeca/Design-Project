import { NextFunction, Request, Response } from 'express';
import { unauthorized } from '../errors/AppError';
import { verifyAccessToken } from '../../modules/auth/services/JwtTokenManager(SingletonDesignPattern)';
import { database } from '../../database/DatabaseManager(SingletonDesignPattern)';
import { AuthUser } from '../interfaces/auth';

type AuthRow = {
  UserID: number;
  FirstName: string;
  LastName: string;
  Email: string;
  IsActive: boolean;
  RoleName: string | null;
  PermissionKey: string | null;
};

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      throw unauthorized('Missing bearer token');
    }

    const token = header.slice('Bearer '.length);
    const payload = verifyAccessToken(token);

    const rows = await database.query<AuthRow>(
      `SELECT u.UserID, u.FirstName, u.LastName, u.Email, u.IsActive, r.RoleName, p.PermissionKey
       FROM Users u
       LEFT JOIN UserRoles ur ON ur.UserID = u.UserID
       LEFT JOIN Roles r ON r.RoleID = ur.RoleID
       LEFT JOIN RolePermissions rp ON rp.RoleID = r.RoleID
       LEFT JOIN Permissions p ON p.PermissionID = rp.PermissionID
       WHERE u.UserID = @userId`,
      { userId: payload.userId }
    );

    const first = rows[0];
    if (!first || !first.IsActive) {
      throw unauthorized('Account is inactive or no longer exists');
    }

    const roles = Array.from(new Set(rows.map((row) => row.RoleName).filter((role): role is string => Boolean(role))));
    const permissions = Array.from(new Set(rows.map((row) => row.PermissionKey).filter((permission): permission is string => Boolean(permission))));

    const user: AuthUser = {
      userId: first.UserID,
      firstName: first.FirstName,
      lastName: first.LastName,
      email: first.Email,
      isActive: first.IsActive,
      roles,
      permissions
    };

    req.auth = { user };
    next();
  } catch (error) {
    next(error);
  }
}
