export type EventListener<T = unknown> = (payload: T) => void | Promise<void>;

class EventBus {
  private listeners = new Map<string, Set<EventListener>>();

  on(event: string, listener: EventListener): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(listener);
  }

  off(event: string, listener: EventListener): void {
    this.listeners.get(event)?.delete(listener);
  }

  async emit(event: string, payload: unknown): Promise<void> {
    const listeners = this.listeners.get(event);
    if (!listeners) return;
    await Promise.allSettled(Array.from(listeners).map((listener) => Promise.resolve(listener(payload))));
  }
}

export const eventBus = new EventBus();
