export type DebugEvent =
  | { type: 'worker:spawn';     workerId: string }
  | { type: 'worker:acquire';   workerId: string; taskId: string }
  | { type: 'worker:release';   workerId: string }
  | { type: 'worker:terminate'; workerId: string }
  | { type: 'task:queue';       taskId: string }
  | { type: 'task:run';         taskId: string; workerId: string }
  | { type: 'task:progress';    taskId: string; pct: number; payload?: unknown }
  | { type: 'task:complete';    taskId: string; workerId: string; durationMs: number }
  | { type: 'task:error';       taskId: string; workerId: string; message: string }
  | { type: 'task:cancel';      taskId: string };

export type DebugEventType = DebugEvent['type'];

type Listener<T extends DebugEventType> = (event: Extract<DebugEvent, { type: T }>) => void;

class DebugBus {
  private buckets = new Map<string, Set<Listener<DebugEventType>>>();
  private history: DebugEvent[] = [];
  private readonly maxHistory = 100;

  on<T extends DebugEventType>(type: T, listener: Listener<T>): () => void {
    let bucket = this.buckets.get(type);
    if (!bucket) {
      bucket = new Set();
      this.buckets.set(type, bucket);
    }
    bucket.add(listener as unknown as Listener<DebugEventType>);
    return () => this.off(type, listener);
  }

  off<T extends DebugEventType>(type: T, listener: Listener<T>): void {
    this.buckets.get(type)?.delete(listener as unknown as Listener<DebugEventType>);
  }

  emit(event: DebugEvent): void {
    this.history.push(event);
    if (this.history.length > this.maxHistory) {
      this.history.splice(0, this.history.length - this.maxHistory);
    }

    const bucket = this.buckets.get(event.type);
    if (!bucket || bucket.size === 0) return;
    for (const fn of bucket) fn(event as Extract<DebugEvent, { type: DebugEventType }>);
  }

  /** Recent events emitted before a UI/logger subscribed. */
  getHistory(): DebugEvent[] {
    return [...this.history];
  }

  /** Remove all listeners — useful in tests */
  clear(): void {
    this.buckets.clear();
    this.history = [];
  }
}

const globalScope = globalThis as unknown as {
  __threadpeaceDebugBus?: DebugBus;
};

export const debugBus = globalScope.__threadpeaceDebugBus ??= new DebugBus();
