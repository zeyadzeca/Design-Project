export interface User {
  userId: number;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber?: string | null;
  isActive: boolean;
  roles: string[];
  permissions: string[];
}

export interface ResourceNode {
  ResourceID: number;
  ParentResourceID: number | null;
  ResourceType: 'BUILDING' | 'ROOM' | 'EQUIPMENT';
  ResourceCode: string;
  ResourceName: string;
  Description?: string | null;
  Capacity?: number | null;
  LocationDescription?: string | null;
  IsAccessible: boolean;
  IsActive: boolean;
  children?: ResourceNode[];
}

export interface ResourceDetails extends ResourceNode {
  features?: { ResourceFeatureID: number; FeatureName: string; FeatureValue?: string | null }[];
  operatingHours?: { OperatingHoursID: number; DayOfWeek: number; OpenTime?: string | null; CloseTime?: string | null; IsClosed: boolean }[];
  maintenance?: { MaintenancePeriodID: number; StartDateTime: string; EndDateTime: string; Reason: string; Status: string }[];
  children?: ResourceNode[];
}

export interface Reservation {
  ReservationID: number;
  ReservationCode: string;
  UserID: number;
  ResourceID: number;
  StartDateTime: string;
  EndDateTime: string;
  Purpose?: string | null;
  AttendeeCount: number;
  Status: string;
  ResourceName?: string;
  ResourceType?: string;
  UserName?: string;
  allowedTransitions?: string[];
  canModify?: boolean;
}

export interface ApiError {
  response?: { data?: { error?: { message?: string; details?: unknown } } };
  message?: string;
}
