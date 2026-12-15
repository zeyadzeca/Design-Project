import { AuthContext } from './shared/interfaces/auth';

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export {};
