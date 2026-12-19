/** Memento: snapshot of the editable fields of a reservation, so a failed/undone update can be restored. */
export interface ReservationSnapshot {
  startDateTime: Date;
  endDateTime: Date;
  purpose: string | null;
  attendeeCount: number;
}

export class ReservationMemento {
  private constructor(readonly reservationId: number, private readonly state: Readonly<ReservationSnapshot>, readonly savedAt: Date) {}

  static capture(reservationId: number, s: ReservationSnapshot): ReservationMemento {
    return new ReservationMemento(reservationId, { ...s, startDateTime: new Date(s.startDateTime), endDateTime: new Date(s.endDateTime) }, new Date());
  }

  getState(): ReservationSnapshot {
    return { ...this.state, startDateTime: new Date(this.state.startDateTime), endDateTime: new Date(this.state.endDateTime) };
  }
}

/** Caretaker: keeps the mementos per reservation (most recent last). */
export class ReservationMementoCaretaker {
  private store = new Map<number, ReservationMemento[]>();

  save(m: ReservationMemento): void {
    const list = this.store.get(m.reservationId) ?? [];
    list.push(m);
    this.store.set(m.reservationId, list.slice(-10));
  }

  pop(reservationId: number): ReservationMemento | undefined {
    return this.store.get(reservationId)?.pop();
  }

  count(reservationId: number): number {
    return this.store.get(reservationId)?.length ?? 0;
  }
}

export const mementoCaretaker = new ReservationMementoCaretaker();
