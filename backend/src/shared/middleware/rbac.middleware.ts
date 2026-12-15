import { NextFunction, Request, Response } from 'express';
import { forbidden, unauthorized } from '../errors/AppError';

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.auth?.user) {
    next(unauthorized());
    return;
  }
  next();
}

export function requirePermission(...permissions: string[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const user = req.auth?.user;
    if (!user) {
      next(unauthorized());
      return;
    }
    if (user.roles.includes('ADMIN') || permissions.some((permission) => user.permissions.includes(permission))) {
      next();
      return;
    }
    next(forbidden(`Missing required permission: ${permissions.join(' or ')}`));
  };
}

export function requireRole(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const user = req.auth?.user;
    if (!user) {
      next(unauthorized());
      return;
    }
    if (roles.some((role) => user.roles.includes(role))) {
      next();
      return;
    }
    next(forbidden(`Required role: ${roles.join(' or ')}`));
  };
}
