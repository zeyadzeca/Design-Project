import { badRequest, conflict, unauthorized } from '../../../shared/errors/AppError';
import { comparePassword, hashPassword } from '../../../shared/utils/password';
import { signAccessToken } from './JwtTokenManager(SingletonDesignPattern)';
import { userRepository } from '../repositories/user.repository';
import { LoginInput, RegisterInput, UpdateProfileInput } from '../dto/auth.dto';
import { notFound } from '../../../shared/errors/AppError';

export class AuthService {
  async register(input: RegisterInput) {
    const existing = await userRepository.findByEmail(input.email);
    if (existing) {
      throw conflict('A user with this email already exists');
    }

    const passwordHash = await hashPassword(input.password);
    const userId = await userRepository.create({
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email.toLowerCase(),
      passwordHash,
      phoneNumber: input.phoneNumber
    });

    const studentRoleId = await userRepository.getRoleIdByName('STUDENT');
    if (studentRoleId) {
      await userRepository.assignRole(userId, studentRoleId, userId);
    }

    return this.login({ email: input.email, password: input.password });
  }

  async login(input: LoginInput) {
    const user = await userRepository.findByEmail(input.email.toLowerCase());
    if (!user || !(await comparePassword(input.password, user.PasswordHash))) {
      throw unauthorized('Invalid email or password');
    }
    if (!user.IsActive) {
      throw unauthorized('Account is inactive');
    }

    const context = await userRepository.getAuthContext(user.UserID);
    const roles = Array.from(new Set(context.map((row) => row.RoleName).filter(Boolean)));
    const permissions = Array.from(new Set(context.map((row) => row.PermissionKey).filter(Boolean)));

    return {
      token: signAccessToken({ userId: user.UserID, email: user.Email, roles, permissions }),
      user: {
        userId: user.UserID,
        firstName: user.FirstName,
        lastName: user.LastName,
        email: user.Email,
        phoneNumber: user.PhoneNumber,
        isActive: user.IsActive,
        roles,
        permissions
      }
    };
  }

  async me(userId: number) {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw notFound('User not found');
    }
    const context = await userRepository.getAuthContext(user.UserID);
    const roles = Array.from(new Set(context.map((row) => row.RoleName).filter(Boolean)));
    const permissions = Array.from(new Set(context.map((row) => row.PermissionKey).filter(Boolean)));
    return {
      userId: user.UserID,
      firstName: user.FirstName,
      lastName: user.LastName,
      email: user.Email,
      phoneNumber: user.PhoneNumber,
      isActive: user.IsActive,
      isEmailVerified: user.IsEmailVerified,
      roles,
      permissions
    };
  }

  async updateProfile(userId: number, input: UpdateProfileInput) {
    if (Object.keys(input).length === 0) {
      throw badRequest('No profile fields provided');
    }
    await userRepository.updateProfile(userId, input);
    return this.me(userId);
  }
}

export const authService = new AuthService();
