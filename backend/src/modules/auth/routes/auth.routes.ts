import { Router } from 'express';
import { authController } from '../controllers/auth.controller';
import { loginSchema, registerSchema, updateProfileSchema } from '../dto/auth.dto';
import { authenticate } from '../../../shared/middleware/auth.middleware';
import { validateBody } from '../../../shared/middleware/validate.middleware';
import { asyncHandler } from '../../../shared/utils/asyncHandler';

export const authRoutes = Router();

authRoutes.post('/register', validateBody(registerSchema), asyncHandler(authController.register));
authRoutes.post('/login', validateBody(loginSchema), asyncHandler(authController.login));
authRoutes.post('/forgot-password', asyncHandler(authController.forgotPassword));
authRoutes.post('/logout', authenticate, asyncHandler(authController.logout));
authRoutes.get('/me', authenticate, asyncHandler(authController.me));
authRoutes.patch('/me', authenticate, validateBody(updateProfileSchema), asyncHandler(authController.updateProfile));
