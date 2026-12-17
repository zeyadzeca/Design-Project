USE CampusReservationDB;
GO
SET NOCOUNT ON;

INSERT dbo.Users (FirstName, LastName, Email, PasswordHash, IsActive, IsEmailVerified)
SELECT v.FirstName, v.LastName, v.Email, N'!demo-account-cannot-login!', 1, 1
FROM (VALUES
  (N'Sara',  N'Hassan',  N'demo.sara@campus.edu'),
  (N'Omar',  N'Nabil',   N'demo.omar@campus.edu'),
  (N'Laila', N'Adel',    N'demo.laila@campus.edu'),
  (N'Youssef',N'Mansour',N'demo.youssef@campus.edu'),
  (N'Nour',  N'Fathy',   N'demo.nour@campus.edu'),
  (N'Karim', N'Samir',   N'demo.karim@campus.edu')
) v(FirstName, LastName, Email)
WHERE NOT EXISTS (SELECT 1 FROM dbo.Users u WHERE u.Email = v.Email);

INSERT dbo.UserRoles (UserID, RoleID)
SELECT u.UserID, r.RoleID
FROM dbo.Users u CROSS JOIN dbo.Roles r
WHERE u.Email LIKE N'demo.%@campus.edu' AND r.RoleName = N'STUDENT'
  AND NOT EXISTS (SELECT 1 FROM dbo.UserRoles x WHERE x.UserID = u.UserID AND x.RoleID = r.RoleID);

INSERT dbo.Resources (ResourceType, ResourceCode, ResourceName, Capacity, LocationDescription, IsAccessible)
SELECT N'BUILDING', N'DEMO-BLD', N'Demo Science Building', NULL, N'Main campus', 1
WHERE NOT EXISTS (SELECT 1 FROM dbo.Resources WHERE ResourceCode = N'DEMO-BLD');

INSERT dbo.Resources (ParentResourceID, ResourceType, ResourceCode, ResourceName, Capacity, LocationDescription, IsAccessible)
SELECT b.ResourceID, v.ResourceType, v.ResourceCode, v.ResourceName, v.Capacity, v.Location, 1
FROM dbo.Resources b
CROSS JOIN (VALUES
  (N'ROOM',      N'DEMO-R101',  N'Study Room 101',      12,   N'Floor 1'),
  (N'ROOM',      N'DEMO-R102',  N'Meeting Room 102',    30,   N'Floor 1'),
  (N'ROOM',      N'DEMO-LAB1',  N'Chemistry Lab 1',     20,   N'Floor 2'),
  (N'EQUIPMENT', N'DEMO-PROJ1', N'Portable Projector',  NULL, N'Store room'),
  (N'EQUIPMENT', N'DEMO-3DP1',  N'3D Printer',          NULL, N'Maker space')
) v(ResourceType, ResourceCode, ResourceName, Capacity, Location)
WHERE b.ResourceCode = N'DEMO-BLD'
  AND NOT EXISTS (SELECT 1 FROM dbo.Resources x WHERE x.ResourceCode = v.ResourceCode);

INSERT dbo.OperatingHours (ResourceID, DayOfWeek, OpenTime, CloseTime, IsClosed)
SELECT r.ResourceID, d.DayNo,
  CASE WHEN d.DayNo <= 5 THEN CAST('08:00' AS TIME) WHEN d.DayNo = 6 THEN CAST('09:00' AS TIME) END,
  CASE WHEN d.DayNo <= 5 THEN CAST('20:00' AS TIME) WHEN d.DayNo = 6 THEN CAST('14:00' AS TIME) END,
  CASE WHEN d.DayNo = 7 THEN 1 ELSE 0 END
FROM dbo.Resources r
CROSS JOIN (VALUES (1),(2),(3),(4),(5),(6),(7)) d(DayNo)
WHERE r.ResourceCode LIKE N'DEMO-%' AND r.ResourceType <> N'BUILDING'
  AND NOT EXISTS (SELECT 1 FROM dbo.OperatingHours x WHERE x.ResourceID = r.ResourceID AND x.DayOfWeek = d.DayNo);

DECLARE @base DATE = DATEFROMPARTS(YEAR(SYSUTCDATETIME()), MONTH(SYSUTCDATETIME()), 1);

WITH Days AS (
  SELECT 0 AS Offset
  UNION ALL SELECT Offset + 1 FROM Days WHERE Offset < 27
),
WorkDays AS (
  SELECT ROW_NUMBER() OVER (ORDER BY Offset) AS DayNo, DATEADD(DAY, Offset, @base) AS D
  FROM Days
  WHERE ((DATEPART(WEEKDAY, DATEADD(DAY, Offset, @base)) + @@DATEFIRST - 2) % 7) + 1 <= 5
),
Res AS (
  SELECT ROW_NUMBER() OVER (ORDER BY ResourceID) AS ResNo, ResourceID
  FROM dbo.Resources WHERE ResourceCode LIKE N'DEMO-%' AND ResourceType <> N'BUILDING'
),
Usr AS (
  SELECT ROW_NUMBER() OVER (ORDER BY UserID) AS UNo, UserID
  FROM dbo.Users WHERE Email LIKE N'demo.%@campus.edu'
),
Slots AS (
  SELECT ROW_NUMBER() OVER (ORDER BY w.DayNo, r.ResNo) AS N, w.D, r.ResourceID
  FROM WorkDays w CROSS JOIN Res r
  WHERE (w.DayNo % 5) < (6 - r.ResNo)
),
Planned AS (
  SELECT s.N, s.ResourceID, u.UserID,
         DATEADD(HOUR, 9 + (s.N * 5) % 9, CAST(s.D AS DATETIME2)) AS StartAt,
         60 + 60 * (s.N % 2) AS Minutes
  FROM Slots s JOIN Usr u ON u.UNo = (s.N % 6) + 1
),
Final AS (
  SELECT p.*,
    CASE WHEN p.StartAt < SYSUTCDATETIME()
         THEN CASE p.N % 10 WHEN 0 THEN N'CANCELLED' WHEN 1 THEN N'NO_SHOW' ELSE N'COMPLETED' END
         ELSE CASE p.N % 10 WHEN 0 THEN N'CANCELLED' WHEN 2 THEN N'PENDING_APPROVAL' ELSE N'APPROVED' END
    END AS Status
  FROM Planned p
)
INSERT dbo.Reservations (ReservationCode, UserID, ResourceID, StartDateTime, EndDateTime, Purpose, AttendeeCount, Status, CancelledAt, CancellationReason)
SELECT N'DEMO-' + RIGHT('0000' + CAST(f.N AS VARCHAR(10)), 4), f.UserID, f.ResourceID, f.StartAt,
       DATEADD(MINUTE, f.Minutes, f.StartAt), N'Demo reservation', 1 + f.N % 8, f.Status,
       CASE WHEN f.Status = N'CANCELLED' THEN DATEADD(DAY, -1, f.StartAt) END,
       CASE WHEN f.Status = N'CANCELLED'
            THEN CHOOSE((f.N % 3) + 1, N'Plans changed', N'Double booked', N'Class cancelled') END
FROM Final f
WHERE NOT EXISTS (SELECT 1 FROM dbo.Reservations x WHERE x.ReservationCode = N'DEMO-' + RIGHT('0000' + CAST(f.N AS VARCHAR(10)), 4));

SELECT Status, COUNT(*) AS DemoReservations
FROM dbo.Reservations WHERE ReservationCode LIKE N'DEMO-%' GROUP BY Status ORDER BY Status;
GO