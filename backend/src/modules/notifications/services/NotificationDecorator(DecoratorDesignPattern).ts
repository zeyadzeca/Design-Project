import { database } from '../../../database/DatabaseManager(SingletonDesignPattern)';

export type NotificationChannelName = 'IN_APP' | 'EMAIL' | 'SMS';

export interface NotificationMessage {
  userId: number;
  reservationId?: number | null;
  notificationType: string;
  title: string;
  message: string;
}

/** Component */
export interface NotificationSender {
  send(message: NotificationMessage): Promise<number>;
}

async function insertNotification(msg: NotificationMessage, channel: NotificationChannelName, alreadyRead: boolean): Promise<number> {
  const rows = await database.query<{ NotificationID: number }>(
    `INSERT INTO Notifications (UserID, ReservationID, NotificationType, Channel, Title, Message, Status, ReadAt)
     OUTPUT INSERTED.NotificationID
     VALUES (@userId, @reservationId, @notificationType, @channel, @title, @message, 'SENT',
             ${alreadyRead ? 'SYSUTCDATETIME()' : 'NULL'})`,
    {
      userId: msg.userId,
      reservationId: msg.reservationId ?? null,
      notificationType: msg.notificationType,
      channel,
      title: msg.title,
      message: msg.message
    }
  );
  return rows[0].NotificationID;
}

/** Concrete component: the core in-app notification */
export class InAppNotificationSender implements NotificationSender {
  send(message: NotificationMessage): Promise<number> {
    return insertNotification(message, 'IN_APP', false);
  }
}

/** Base decorator */
abstract class NotificationDecorator implements NotificationSender {
  constructor(protected readonly wrapped: NotificationSender) {}
  send(message: NotificationMessage): Promise<number> {
    return this.wrapped.send(message);
  }
}

/** Adds a (mock) email channel on top of any sender */
export class EmailNotificationDecorator extends NotificationDecorator {
  async send(message: NotificationMessage): Promise<number> {
    const id = await this.wrapped.send(message);
    try {
      await insertNotification(message, 'EMAIL', true);
      console.log(`[EMAIL mock] user ${message.userId}: ${message.title}`);
    } catch (error) {
      console.error('Email channel failed', error);
    }
    return id;
  }
}

/** Adds a (mock) SMS channel on top of any sender */
export class SmsNotificationDecorator extends NotificationDecorator {
  async send(message: NotificationMessage): Promise<number> {
    const id = await this.wrapped.send(message);
    try {
      await insertNotification(message, 'SMS', true);
      console.log(`[SMS mock] user ${message.userId}: ${message.title}`);
    } catch (error) {
      console.error('SMS channel failed', error);
    }
    return id;
  }
}

/** Composes the decorator chain for the requested channels */
export function buildNotificationSender(channels: NotificationChannelName[]): NotificationSender {
  let sender: NotificationSender = new InAppNotificationSender();
  if (channels.includes('EMAIL')) sender = new EmailNotificationDecorator(sender);
  if (channels.includes('SMS')) sender = new SmsNotificationDecorator(sender);
  return sender;
}