import type { TaskHandle as ITaskHandle, TaskRunPayload } from '../core/types.js';
import { TaskHandle } from './task-handle.js';
import { getOrCreateTaskPool } from './pool-singleton.js';
import { makeEnvelope } from '../comms/protocol.js';

/**
 * Run fn(args) in a pooled worker and return a TaskHandle.
 * The function must be self-contained (no outer-scope closure references).
 *
 * @example
 * const handle = task(heavyFn, [data])
 *   .on('progress', pct => bar.update(pct))
 *   .on('complete', result => show(result));
 */
export function task<TArgs extends unknown[], TReturn>(
  fn: (...args: TArgs) => TReturn | Promise<TReturn>,
  args: TArgs,
): ITaskHandle<TReturn> {
  return taskFromSource<TArgs, TReturn>(fn.toString(), args);
}

/**
 * Internal variant used by offload() to skip re-serializing the function source
 * on every invocation — the source is serialized once at offload() wrap time.
 */
export function taskFromSource<TArgs extends unknown[], TReturn>(
  fnSource: string,
  args: TArgs,
): ITaskHandle<TReturn> {
  const handle = new TaskHandle<TReturn>();
  const taskId = handle.id;
  const pool = getOrCreateTaskPool();

  pool.acquire(taskId, handle as TaskHandle<unknown>).then((worker) => {
    // If cancel() was called before acquire() resolved, return the worker immediately.
    if (handle.isCancelled()) {
      worker.cancel(taskId);
      pool.release(worker);
      return;
    }

    handle.setCancelFn(() => {
      worker.cancel(taskId);
      pool.release(worker);
    });

    const payload: TaskRunPayload = { taskId, fnSource, args: args as unknown[] };
    worker.post(makeEnvelope('TASK_RUN', payload, { taskId }));

    const release = () => pool.release(worker);
    handle.on('complete', release);
    handle.on('error', release);
  });

  return handle;
}
