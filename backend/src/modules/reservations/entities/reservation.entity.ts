export interface ReservationRecord {
  ReservationID: number;
  ReservationCode: string;
  UserID: number;
  ResourceID: number;
  StartDateTime: Date;
  EndDateTime: Date;
  Purpose: string | null;
  AttendeeCount: number;
  Status: string;
  CreatedAt: Date;
  UpdatedAt: Date | null;
  CancelledAt: Date | null;
  CancellationReason: string | null;
  IdempotencyKey: string | null;
}

export interface ReservationSummary extends ReservationRecord {
  UserName?: string;
  Email?: string;
  ResourceName?: string;
  ResourceType?: string;
}
