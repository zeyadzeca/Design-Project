USE CampusReservationDB;
GO

ALTER TABLE dbo.CalendarEvents ALTER COLUMN ReservationID BIGINT NULL;
GO

IF COL_LENGTH('dbo.CalendarEvents', 'UserID') IS NULL
    ALTER TABLE dbo.CalendarEvents ADD UserID BIGINT NULL;
IF COL_LENGTH('dbo.CalendarEvents', 'ResourceID') IS NULL
    ALTER TABLE dbo.CalendarEvents ADD ResourceID BIGINT NULL;
IF COL_LENGTH('dbo.CalendarEvents', 'Description') IS NULL
    ALTER TABLE dbo.CalendarEvents ADD Description NVARCHAR(1000) NULL;
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_CalendarEvents_Users')
    ALTER TABLE dbo.CalendarEvents ADD CONSTRAINT FK_CalendarEvents_Users FOREIGN KEY (UserID) REFERENCES dbo.Users(UserID);
IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_CalendarEvents_Resources')
    ALTER TABLE dbo.CalendarEvents ADD CONSTRAINT FK_CalendarEvents_Resources FOREIGN KEY (ResourceID) REFERENCES dbo.Resources(ResourceID);

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_CalendarEvents_Import' AND object_id = OBJECT_ID('dbo.CalendarEvents'))
    CREATE UNIQUE INDEX UX_CalendarEvents_Import ON dbo.CalendarEvents(UserID, Provider, ExternalEventID)
    WHERE ExternalEventID IS NOT NULL AND UserID IS NOT NULL;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_CalendarEvents_UserRange' AND object_id = OBJECT_ID('dbo.CalendarEvents'))
    CREATE INDEX IX_CalendarEvents_UserRange ON dbo.CalendarEvents(UserID, EventStart, EventEnd);
GO