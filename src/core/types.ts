// ─── Task event map ───────────────────────────────────────────────────────────

export interface TaskEvents<TReturn> {
  complete: (result: TReturn) => void;
  error: (err: Error) => void;
  progress: (pct: number, payload?: unknown) => void;
}

// ─── TaskHandle ───────────────────────────────────────────────────────────────

export interface TaskHandle<TReturn> extends PromiseLike<TReturn> {
  readonly id: string;
  on<K extends keyof TaskEvents<TReturn>>(event: K, listener: TaskEvents<TReturn>[K]): this;
  off<K extends keyof TaskEvents<TReturn>>(event: K, listener: TaskEvents<TReturn>[K]): this;
  cancel(): void;
}

// ─── Offloaded function ───────────────────────────────────────────────────────

export type OffloadedFn<TArgs extends unknown[], TReturn> = (
  ...args: TArgs
) => Promise<TReturn>;

// ─── Module proxy ─────────────────────────────────────────────────────────────

export type ModuleProxy<T extends Record<string, (...args: unknown[]) => unknown>> = {
  [K in keyof T]: T[K] extends (...args: infer A) => infer R
    ? (...args: A) => TaskHandle<Awaited<R>>
    : never;
};

// ─── Config ───────────────────────────────────────────────────────────────────

export interface PoolConfig {
  min?: number;
  max?: number;
  idleTimeout?: number;
  strategy?: 'round-robin' | 'least-busy' | 'lifo';
}

export interface ThreadpeaceConfig {
  pool?: PoolConfig;
  comms?: 'atomics' | 'message-channel' | 'auto';
  sharedBufferSize?: number;
  workerDir?: string;
  resolveUrl?: (url: string) => string;
  onWorkerError?: (err: WorkerError) => void;
  forward?: string[];
  loadOnMainThread?: RegExp[];
  debug?: boolean;
}

// ─── Errors ───────────────────────────────────────────────────────────────────

export interface WorkerErrorInfo {
  message: string;
  taskId?: string;
  workerId?: string;
  stack?: string;
}

// ─── Wire protocol ────────────────────────────────────────────────────────────

export type MessageType =
  | 'TASK_RUN'
  | 'TASK_RESULT'
  | 'TASK_ERROR'
  | 'TASK_PROGRESS'
  | 'TASK_CANCEL'
  | 'DOM_GET'
  | 'DOM_SET'
  | 'DOM_CALL'
  | 'DOM_RESULT'
  | 'WORKER_READY'
  | 'WORKER_ACK'
  | 'DOM_INIT';

export interface Envelope<T = unknown> {
  type: MessageType;
  id: string;
  taskId?: string;
  payload: T;
  transfer?: Transferable[];
}

// ─── Pool internals ───────────────────────────────────────────────────────────

export interface QueuedTask {
  resolve: (worker: unknown) => void;
  reject: (err: Error) => void;
}

// ─── Worker-internal ─────────────────────────────────────────────────────────

export interface TaskRunPayload {
  taskId: string;
  fnSource: string;
  args: unknown[];
}

export interface TaskResultPayload {
  taskId: string;
  result: unknown;
}

export interface TaskErrorPayload {
  taskId: string;
  message: string;
  stack?: string;
}

export interface TaskProgressPayload {
  taskId: string;
  pct: number;
  payload?: unknown;
}

export interface DomAccessPayload {
  path: string[];
  args?: unknown[];
  value?: unknown;
}

export interface DomResultPayload {
  value: unknown;
  error?: string;
}

export interface DomInitPayload {
  userAgent: string;
  language: string;
  languages?: readonly string[];
  platform?: string;
  href: string;
  referrer?: string;
  title?: string;
  screenWidth: number;
  screenHeight: number;
  innerWidth?: number;
  innerHeight?: number;
  devicePixelRatio: number;
  cookie: string;
  forward?: string[];
}

// ─── Re-export WorkerError (class defined in errors.ts) ───────────────────────

export class WorkerError extends Error {
  constructor(
    message: string,
    public readonly taskId?: string,
    public readonly workerId?: string,
  ) {
    super(message);
    this.name = 'WorkerError';
  }
}
