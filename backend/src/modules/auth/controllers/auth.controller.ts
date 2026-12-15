import { Request, Response } from 'express';
import { authService } from '../services/auth.service';
import { success } from '../../../shared/utils/response';

export class AuthController {
  register = async (req: Request, res: Response) => {
    const result = await authService.register(req.body);
    success(res, result, undefined, 201);
  };

  login = async (req: Request, res: Response) => {
    const result = await authService.login(req.body);
    success(res, result);
  };

  me = async (req: Request, res: Response) => {
    success(res, await authService.me(req.auth!.user.userId));
  };

  updateProfile = async (req: Request, res: Response) => {
    success(res, await authService.updateProfile(req.auth!.user.userId, req.body));
  };

  forgotPassword = async (_req: Request, res: Response) => {
    success(res, { message: 'If the email exists, password reset instructions would be sent. Email delivery is not configured in this local deployment.' });
  };

  logout = async (_req: Request, res: Response) => {
    success(res, { message: 'Logged out successfully' });
  };
}

export const authController = new AuthController();
