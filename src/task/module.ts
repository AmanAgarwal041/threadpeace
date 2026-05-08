import type { ModuleProxy } from '../core/types.js';
import { TaskHandle } from './task-handle.js';
import { WorkerPool } from '../pool/worker-pool.js';
import { makeEnvelope } from '../comms/protocol.js';
import type { TaskRunPayload } from '../core/types.js';

// Worker source injected at build time
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import taskWorkerSource from 'worker:../workers/task-worker.ts';

/**
 * Load a module path into a worker and return a typed proxy where every
 * exported function returns a TaskHandle.
 *
 * @example
 * const analytics = await module<typeof import('./analytics')>('./analytics.js');
 * const report = await analytics.generateReport(params);
 */
export async function module<T extends Record<string, (...args: unknown[]) => unknown>>(
  path: string,
  options: { dedicated?: boolean } = {},
): Promise<ModuleProxy<T>> {
  const pool = new WorkerPool(taskWorkerSource, { min: 1, max: options.dedicated ? 1 : 4 });

  // Build the proxy handler — each property access returns a function that
  // dispatches a TASK_RUN with the method name and the module path
  const proxy = new Proxy({} as ModuleProxy<T>, {
    get(_target, prop: string) {
      return (...args: unknown[]) => {
        const handle = new TaskHandle<unknown>();

        const fnSource = `
          async function __module_call__(...args) {
            const mod = await import(${JSON.stringify(path)});
            return mod[${JSON.stringify(prop)}](...args);
          }
          return __module_call__(...arguments);
        `;

        pool.acquire(handle.id, handle).then((worker) => {
          const payload: TaskRunPayload = { taskId: handle.id, fnSource, args };
          worker.post(makeEnvelope('TASK_RUN', payload, { taskId: handle.id }));

          const release = () => pool.release(worker);
          handle.on('complete', release);
          handle.on('error', release);
        });

        return handle;
      };
    },
  });

  return proxy;
}
