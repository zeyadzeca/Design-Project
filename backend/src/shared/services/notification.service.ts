import { database } from '../../database/db';

export class NotificationService {
  async create(input: { userId: number; reservationId?: number | null; notificationType: string; title: string; message: string; channel?: string }) {
    const rows = await database.query<{ NotificationID: number }>(
      `INSERT INTO Notifications (UserID, ReservationID, NotificationType, Channel, Title, Message, Status)
       OUTPUT INSERTED.NotificationID
       VALUES (@userId, @reservationId, @notificationType, @channel, @title, @message, 'SENT')`,
      {
        userId: input.userId,
        reservationId: input.reservationId ?? null,
        notificationType: input.notificationType,
        channel: input.channel || 'IN_APP',
        title: input.title,
        message: input.message
      }
    );
    return rows[0].NotificationID;
  }

  async listForUser(userId: number, unreadOnly = false) {
    return database.query(
      `SELECT * FROM Notifications
       WHERE UserID = @userId
         AND (@unreadOnly = 0 OR ReadAt IS NULL)
       ORDER BY CreatedAt DESC`,
      { userId, unreadOnly: unreadOnly ? 1 : 0 }
    );
  }

  async markRead(notificationId: number, userId: number) {
    await database.query(
      'UPDATE Notifications SET ReadAt = SYSUTCDATETIME(), Status = \'READ\' WHERE NotificationID = @notificationId AND UserID = @userId',
      { notificationId, userId }
    );
  }
}

export const notificationService = new NotificationService();
