import { PoolWorker } from './pool-worker.js';
import type { PoolConfig } from './pool-config.js';
import { DEFAULT_POOL_CONFIG } from './pool-config.js';
import { deferred, type Deferred } from '../utils/deferred.js';
import type { TaskHandle } from '../task/task-handle.js';
import { debugBus } from '../debug/debug-bus.js';
import type { PoolStats } from '../debug/stats.js';

interface QueuedAcquire {
  def: Deferred<PoolWorker>;
}

export class WorkerPool {
  private config: PoolConfig;
  private workerSource: string;
  private workers: PoolWorker[] = [];
  private idle: PoolWorker[] = [];
  private queue: QueuedAcquire[] = [];
  private idleTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private rrIndex = 0;

  constructor(workerSource: string, config: Partial<PoolConfig> = {}) {
    this.workerSource = workerSource;
    this.config = { ...DEFAULT_POOL_CONFIG, ...config };

    for (let i = 0; i < this.config.min; i++) {
      const w = this.spawn();
      this.idle.push(w);
    }
  }

  async acquire(taskId: string, handle: TaskHandle<unknown>): Promise<PoolWorker> {
    let worker: PoolWorker;

    if (this.idle.length > 0) {
      worker = this.pick();
    } else if (this.workers.length < this.config.max) {
      worker = this.spawn();
    } else {
      debugBus.emit({ type: 'task:queue', taskId });
      const def = deferred<PoolWorker>();
      this.queue.push({ def });
      worker = await def.promise;
    }

    const timer = this.idleTimers.get(worker.id);
    if (timer) {
      clearTimeout(timer);
      this.idleTimers.delete(worker.id);
    }

    worker.inFlight++;
    worker.registerHandle(taskId, handle);
    debugBus.emit({ type: 'worker:acquire', workerId: worker.id, taskId });
    return worker;
  }

  release(worker: PoolWorker): void {
    if (this.queue.length > 0) {
      const { def } = this.queue.shift()!;
      def.resolve(worker);
      return;
    }

    if (this.workers.length > this.config.min) {
      const timer = setTimeout(() => {
        this.terminate(worker);
      }, this.config.idleTimeout);
      this.idleTimers.set(worker.id, timer);
    }

    this.idle.push(worker);
    debugBus.emit({ type: 'worker:release', workerId: worker.id });
  }

  async drain(): Promise<void> {
    // Wait until no tasks are queued AND no workers are actively running a task.
    // Checking only queue.length was wrong — a pool with busy workers and an empty
    // queue would exit immediately while tasks were still running.
    while (this.queue.length > 0 || this.workers.some((w) => w.inFlight > 0)) {
      await new Promise<void>((r) => setTimeout(r, 50));
    }
    for (const w of this.workers) w.terminate();
    this.workers = [];
    this.idle = [];
  }

  private pick(): PoolWorker {
    const { strategy } = this.config;
    if (strategy === 'lifo') return this.idle.pop()!;
    if (strategy === 'round-robin') {
      const w = this.idle[this.rrIndex % this.idle.length];
      this.idle.splice(this.rrIndex % this.idle.length, 1);
      this.rrIndex++;
      return w;
    }
    // least-busy: already filtered to idle, just pop
    return this.idle.pop()!;
  }

  stats(): PoolStats {
    return {
      total: this.workers.length,
      idle: this.idle.length,
      busy: this.workers.length - this.idle.length,
      queued: this.queue.length,
    };
  }

  private spawn(): PoolWorker {
    const w = new PoolWorker(this.workerSource);
    this.workers.push(w);
    debugBus.emit({ type: 'worker:spawn', workerId: w.id });
    return w;
  }

  private terminate(worker: PoolWorker): void {
    worker.terminate();
    this.workers = this.workers.filter((w) => w.id !== worker.id);
    this.idle = this.idle.filter((w) => w.id !== worker.id);
    this.idleTimers.delete(worker.id);
    debugBus.emit({ type: 'worker:terminate', workerId: worker.id });
  }
}
