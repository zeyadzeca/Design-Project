export interface AuthUser {
  userId: number;
  firstName: string;
  lastName: string;
  email: string;
  isActive: boolean;
  roles: string[];
  permissions: string[];
}

export interface AuthContext {
  user: AuthUser;
}
