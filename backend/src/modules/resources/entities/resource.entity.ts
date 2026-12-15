export interface ResourceRecord {
  ResourceID: number;
  ParentResourceID: number | null;
  ResourceType: 'BUILDING' | 'ROOM' | 'EQUIPMENT';
  ResourceCode: string;
  ResourceName: string;
  Description: string | null;
  Capacity: number | null;
  LocationDescription: string | null;
  IsAccessible: boolean;
  IsActive: boolean;
  CreatedAt: Date;
  UpdatedAt: Date | null;
  CreatedBy: number | null;
}

export interface ResourceFeatureRecord {
  ResourceFeatureID: number;
  ResourceID: number;
  FeatureName: string;
  FeatureValue: string | null;
}

export interface OperatingHoursRecord {
  OperatingHoursID: number;
  ResourceID: number;
  DayOfWeek: number;
  OpenTime: string | null;
  CloseTime: string | null;
  IsClosed: boolean;
}

export interface MaintenancePeriodRecord {
  MaintenancePeriodID: number;
  ResourceID: number;
  StartDateTime: Date;
  EndDateTime: Date;
  Reason: string;
  Status: string;
  CreatedBy: number | null;
  CreatedAt: Date;
}
