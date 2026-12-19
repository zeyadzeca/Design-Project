import { database } from '../../database/DatabaseManager(SingletonDesignPattern)';
import { buildNotificationSender, NotificationChannelName } from '../../modules/notifications/services/NotificationDecorator(DecoratorDesignPattern)';

/** Which channels each notification type goes through (Decorator composition) */
const CHANNELS_BY_TYPE: Record<string, NotificationChannelName[]> = {
  WAITLIST_OFFER: ['IN_APP', 'EMAIL', 'SMS'],
  WAITLIST_OFFER_EXPIRED: ['IN_APP', 'EMAIL'],
  RESERVATION_NO_SHOW: ['IN_APP', 'EMAIL'],
  RESERVATION_AUTO_RELEASED: ['IN_APP', 'EMAIL']
};

export class NotificationService {
  // `channel` is kept so existing callers keep compiling; channels are now chosen by notification type.
  async create(input: { userId: number; reservationId?: number | null; notificationType: string; title: string; message: string; channel?: string }) {
    const channels = CHANNELS_BY_TYPE[input.notificationType] ?? ['IN_APP'];
    return buildNotificationSender(channels).send({
      userId: input.userId,
      reservationId: input.reservationId ?? null,
      notificationType: input.notificationType,
      title: input.title,
      message: input.message
    });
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

  async unreadCount(userId: number): Promise<number> {
    const rows = await database.query<{ Total: number }>(
      `SELECT COUNT(*) AS Total FROM Notifications
       WHERE UserID = @userId AND ReadAt IS NULL AND Channel = 'IN_APP'`,
      { userId }
    );
    return rows[0]?.Total ?? 0;
  }

  async markRead(notificationId: number, userId: number) {
    await database.query(
      'UPDATE Notifications SET ReadAt = SYSUTCDATETIME(), Status = \'READ\' WHERE NotificationID = @notificationId AND UserID = @userId',
      { notificationId, userId }
    );
  }

  async markAllRead(userId: number) {
    await database.query(
      'UPDATE Notifications SET ReadAt = SYSUTCDATETIME(), Status = \'READ\' WHERE UserID = @userId AND ReadAt IS NULL',
      { userId }
    );
  }
}

export const notificationService = new NotificationService();