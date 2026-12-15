-- Non-destructive performance indexes for reservation overlap checks and common lookups.
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Reservations_Resource_Time' AND object_id = OBJECT_ID('dbo.Reservations'))
BEGIN
  CREATE INDEX IX_Reservations_Resource_Time
  ON dbo.Reservations (ResourceID, StartDateTime, EndDateTime)
  INCLUDE (Status, UserID, ReservationCode);
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Resources_Parent' AND object_id = OBJECT_ID('dbo.Resources'))
BEGIN
  CREATE INDEX IX_Resources_Parent ON dbo.Resources (ParentResourceID) INCLUDE (ResourceType, IsActive);
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_OperatingHours_Resource' AND object_id = OBJECT_ID('dbo.OperatingHours'))
BEGIN
  CREATE INDEX IX_OperatingHours_Resource ON dbo.OperatingHours (ResourceID, DayOfWeek);
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Maintenance_Resource_Time' AND object_id = OBJECT_ID('dbo.MaintenancePeriods'))
BEGIN
  CREATE INDEX IX_Maintenance_Resource_Time
  ON dbo.MaintenancePeriods (ResourceID, Status, StartDateTime, EndDateTime);
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_WaitlistEntries_Queue' AND object_id = OBJECT_ID('dbo.WaitlistEntries'))
BEGIN
  CREATE INDEX IX_WaitlistEntries_Queue ON dbo.WaitlistEntries (WaitlistID, Status, QueuePosition);
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Notifications_User_Read' AND object_id = OBJECT_ID('dbo.Notifications'))
BEGIN
  CREATE INDEX IX_Notifications_User_Read ON dbo.Notifications (UserID, ReadAt, CreatedAt);
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_ApprovalSteps_Request_Status' AND object_id = OBJECT_ID('dbo.ApprovalSteps'))
BEGIN
  CREATE INDEX IX_ApprovalSteps_Request_Status ON dbo.ApprovalSteps (ApprovalRequestID, Status, StepOrder);
END

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_UserTrainings_User_Training' AND object_id = OBJECT_ID('dbo.UserTrainings'))
BEGIN
  CREATE INDEX IX_UserTrainings_User_Training ON dbo.UserTrainings (UserID, TrainingID, ExpiresAt);
END
