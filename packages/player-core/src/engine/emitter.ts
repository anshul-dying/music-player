import { getPlayerLogger } from '../logger';

/**
 * Portable Typed EventEmitter for PlayerEngine
 */
export class TypedEventEmitter<Events extends Record<string, (...args: any[]) => void>> {
  private listeners: { [K in keyof Events]?: Set<Events[K]> } = {};

  on<K extends keyof Events>(event: K, listener: Events[K]): () => void {
    if (!this.listeners[event]) {
      this.listeners[event] = new Set();
    }
    this.listeners[event]!.add(listener);
    return () => this.off(event, listener);
  }

  off<K extends keyof Events>(event: K, listener: Events[K]): void {
    this.listeners[event]?.delete(listener);
  }

  emit<K extends keyof Events>(event: K, ...args: Parameters<Events[K]>): void {
    const handlers = this.listeners[event];
    if (handlers) {
      for (const handler of handlers) {
        try {
          handler(...args);
        } catch (e) {
          getPlayerLogger().error({ event: String(event), err: e }, 'Error in TypedEventEmitter listener');
        }
      }
    }
  }

  removeAllListeners(): void {
    this.listeners = {};
  }
}
