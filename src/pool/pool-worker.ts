import type { Envelope, TaskResultPayload, TaskErrorPayload, TaskProgressPayload } from '../core/types.js';
import { WorkerError } from '../core/errors.js';
import { isEnvelope } from '../comms/protocol.js';
import { uid } from '../utils/uid.js';
import type { TaskHandle } from '../task/task-handle.js';
import { debugBus } from '../debug/debug-bus.js';

// Swappable factory — tests override this to use worker_threads instead of Web Workers
type WorkerLike = Pick<Worker, 'postMessage' | 'terminate' | 'onmessage' | 'onerror'> & {
  addEventListener(type: 'message', fn: (e: MessageEvent) => void): void;
};
let workerFactory: (source: string) => WorkerLike = (source: string): WorkerLike => {
  const blob = new Blob([source], { type: 'text/javascript' });
  const url = URL.createObjectURL(blob);
  const w = new Worker(url);
  URL.revokeObjectURL(url);
  return w;
};

export function setWorkerFactory(fn: (source: string) => WorkerLike): void {
  workerFactory = fn;
}

const NO_TRANSFER: Transferable[] = [];

export class PoolWorker {
  readonly id: string = uid();
  inFlight = 0;
  private worker: WorkerLike;
  private handles = new Map<string, TaskHandle<unknown>>();
  private taskStartTimes = new Map<string, number>();

  constructor(workerSource: string) {
    this.worker = workerFactory(workerSource);

    this.worker.onmessage = (e: MessageEvent) => {
      if (!isEnvelope(e.data)) return;
      this.route(e.data as Envelope);
    };

    this.worker.onerror = (e) => {
      console.error(`[threadpeace] Worker ${this.id} error:`, e.message);
    };
  }

  registerHandle(taskId: string, handle: TaskHandle<unknown>): void {
    this.handles.set(taskId, handle);
  }

  unregisterHandle(taskId: string): void {
    this.handles.delete(taskId);
  }

  post(envelope: Envelope, transfer?: Transferable[]): void {
    if (envelope.type === 'TASK_RUN' && envelope.taskId) {
      this.taskStartTimes.set(envelope.taskId, Date.now());
      debugBus.emit({ type: 'task:run', taskId: envelope.taskId, workerId: this.id });
    }
    this.worker.postMessage(envelope, transfer ?? NO_TRANSFER);
  }

  cancel(taskId: string): void {
    this.post({ type: 'TASK_CANCEL', id: uid(), taskId, payload: null });
    this.handles.delete(taskId);
    this.taskStartTimes.delete(taskId);
    this.inFlight = Math.max(0, this.inFlight - 1);
  }

  terminate(): void {
    this.worker.terminate();
  }

  private route(env: Envelope): void {
    const taskId = env.taskId;
    if (!taskId) return;

    const handle = this.handles.get(taskId);

    switch (env.type) {
      case 'TASK_RESULT': {
        const p = env.payload as TaskResultPayload;
        const durationMs = Date.now() - (this.taskStartTimes.get(taskId) ?? Date.now());
        this.inFlight = Math.max(0, this.inFlight - 1);
        this.handles.delete(taskId);
        this.taskStartTimes.delete(taskId);
        debugBus.emit({ type: 'task:complete', taskId, workerId: this.id, durationMs });
        handle?.settle(p.result);
        break;
      }
      case 'TASK_ERROR': {
        const p = env.payload as TaskErrorPayload;
        this.inFlight = Math.max(0, this.inFlight - 1);
        this.handles.delete(taskId);
        this.taskStartTimes.delete(taskId);
        debugBus.emit({ type: 'task:error', taskId, workerId: this.id, message: p.message });
        const err = new WorkerError(p.message, taskId, this.id);
        if (p.stack) err.stack = p.stack;
        handle?.fail(err);
        break;
      }
      case 'TASK_PROGRESS': {
        const p = env.payload as TaskProgressPayload;
        debugBus.emit({ type: 'task:progress', taskId, pct: p.pct, payload: p.payload });
        handle?.progress(p.pct, p.payload);
        break;
      }
    }
  }
}
