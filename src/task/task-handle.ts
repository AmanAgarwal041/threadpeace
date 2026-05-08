import type { TaskEvents } from '../core/types.js';
import { deferred } from '../utils/deferred.js';
import { CancelledError } from '../core/errors.js';
import { uid } from '../utils/uid.js';
import { debugBus } from '../debug/debug-bus.js';

type Listener<T> = TaskEvents<T>[keyof TaskEvents<T>];

export class TaskHandle<TReturn> implements PromiseLike<TReturn> {
  readonly id: string = uid();

  private listeners = new Map<keyof TaskEvents<TReturn>, Listener<TReturn>[]>();
  private def = deferred<TReturn>();
  private cancelled = false;
  private settled = false;
  private cancelFn: (() => void) | null = null;
  // Suppresses unhandled rejection when the user handles errors via .on('error')
  private rejectionSuppressed = false;

  // Called by PoolWorker when task completes
  settle(result: unknown): void {
    if (this.cancelled) return;
    this.settled = true;
    this.emit('complete', result as TReturn);
    this.def.resolve(result as TReturn);
  }

  fail(err: Error): void {
    if (this.cancelled) return;
    this.settled = true;
    this.emit('error', err);
    this.def.reject(err);
  }

  progress(pct: number, payload?: unknown): void {
    if (this.cancelled) return;
    this.emit('progress', pct, payload);
  }

  on<K extends keyof TaskEvents<TReturn>>(event: K, listener: TaskEvents<TReturn>[K]): this {
    const list = this.listeners.get(event) ?? [];
    list.push(listener as Listener<TReturn>);
    this.listeners.set(event, list);
    // Suppress the internal promise rejection so that using .on('error') alone
    // does not produce an unhandled rejection warning
    if (event === 'error' && !this.rejectionSuppressed) {
      this.rejectionSuppressed = true;
      this.def.promise.catch(() => {});
    }
    return this;
  }

  off<K extends keyof TaskEvents<TReturn>>(event: K, listener: TaskEvents<TReturn>[K]): this {
    const list = this.listeners.get(event) ?? [];
    this.listeners.set(
      event,
      list.filter((l) => l !== (listener as Listener<TReturn>)),
    );
    return this;
  }

  isCancelled(): boolean {
    return this.cancelled;
  }

  cancel(): void {
    if (this.cancelled || this.settled) return;
    this.cancelled = true;
    this.cancelFn?.();
    debugBus.emit({ type: 'task:cancel', taskId: this.id });
    this.def.reject(new CancelledError());
  }

  setCancelFn(fn: () => void): void {
    this.cancelFn = fn;
  }

  then<TResult1 = TReturn, TResult2 = never>(
    onfulfilled?: ((value: TReturn) => TResult1 | PromiseLike<TResult1>) | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): Promise<TResult1 | TResult2> {
    return this.def.promise.then(onfulfilled, onrejected);
  }

  private emit(event: 'complete', result: TReturn): void;
  private emit(event: 'error', err: Error): void;
  private emit(event: 'progress', pct: number, payload?: unknown): void;
  private emit(event: keyof TaskEvents<TReturn>, ...args: unknown[]): void {
    const list = this.listeners.get(event) ?? [];
    for (const fn of list) {
      try {
        (fn as (...a: unknown[]) => void)(...args);
      } catch (err) {
        console.error('[threadpeace] Uncaught error in event listener:', err);
      }
    }
  }
}

export function createHandle<T>(): TaskHandle<T> {
  return new TaskHandle<T>();
}
