import { WorkerPool } from '../pool/worker-pool.js';
import { getConfig } from '../core/registry.js';

let taskPool: WorkerPool | null = null;

// Worker source is injected at build time via the inline-worker Rollup plugin
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore — resolved by rollup-plugin-inline-worker at build time
import taskWorkerSource from 'worker:../workers/task-worker.ts';

export function getOrCreateTaskPool(): WorkerPool {
  if (taskPool) return taskPool;

  let config;
  try {
    config = getConfig();
  } catch {
    config = null;
  }

  taskPool = new WorkerPool(taskWorkerSource, config?.pool ?? {});
  return taskPool;
}

/** Returns the pool if it already exists, null otherwise. Does NOT create one. */
export function getExistingTaskPool(): WorkerPool | null {
  return taskPool;
}

export function resetTaskPool(): void {
  taskPool = null;
}
