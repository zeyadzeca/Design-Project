import jwt from 'jsonwebtoken';
import { config } from '../../config';

export type JwtPayload = {
  userId: number;
  email: string;
  roles: string[];
  permissions: string[];
};

export function signAccessToken(payload: JwtPayload): string {
  return jwt.sign(payload, config.jwt.secret, { expiresIn: config.jwt.expiresIn } as jwt.SignOptions);
}

export function verifyAccessToken(token: string): JwtPayload {
  return jwt.verify(token, config.jwt.secret) as JwtPayload;
}
