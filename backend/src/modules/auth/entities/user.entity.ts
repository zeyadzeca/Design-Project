export interface UserRecord {
  UserID: number;
  FirstName: string;
  LastName: string;
  Email: string;
  PasswordHash: string;
  PhoneNumber: string | null;
  IsActive: boolean;
  IsEmailVerified: boolean;
  CreatedAt: Date;
  UpdatedAt: Date | null;
}

export interface UserSummary extends Omit<UserRecord, 'PasswordHash'> {
  Roles: string[];
  Permissions: string[];
}
