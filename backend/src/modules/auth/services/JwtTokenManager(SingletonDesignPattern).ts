import jwt from 'jsonwebtoken';
import { config } from '../../../config';

export type JwtPayload = {
  userId: number;
  email: string;
  roles: string[];
  permissions: string[];
};

/** Singleton: the single issuer/verifier of access tokens for the whole process. */
export class JwtTokenManager {
  private static instance: JwtTokenManager;
  private constructor() {}

  static getInstance(): JwtTokenManager {
    if (!JwtTokenManager.instance) JwtTokenManager.instance = new JwtTokenManager();
    return JwtTokenManager.instance;
  }

  sign(payload: JwtPayload): string {
    return jwt.sign(payload, config.jwt.secret, { expiresIn: config.jwt.expiresIn } as jwt.SignOptions);
  }

  /** Throws on expired / tampered tokens. */
  verify(token: string): JwtPayload {
    return jwt.verify(token, config.jwt.secret) as JwtPayload;
  }
}

export const jwtTokenManager = JwtTokenManager.getInstance();
export const signAccessToken = (p: JwtPayload) => jwtTokenManager.sign(p);
export const verifyAccessToken = (t: string) => jwtTokenManager.verify(t);
