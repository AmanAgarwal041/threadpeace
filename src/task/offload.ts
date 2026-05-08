import type { OffloadedFn } from '../core/types.js';
import { taskFromSource } from './task.js';

/**
 * Wraps a self-contained function so every call runs in a pooled worker.
 * The returned function is fully typed and returns a Promise.
 *
 * fn.toString() is called once at wrap time and reused on every invocation —
 * calling the returned function in a tight loop does not re-serialize the source.
 *
 * @example
 * const crunch = offload(async (data: number[]) => data.reduce((a, b) => a + b, 0));
 * const sum = await crunch([1, 2, 3]);
 */
export function offload<TArgs extends unknown[], TReturn>(
  fn: (...args: TArgs) => TReturn | Promise<TReturn>,
): OffloadedFn<TArgs, TReturn> {
  const fnSource = fn.toString();
  return (...args: TArgs): Promise<TReturn> => {
    const handle = taskFromSource<TArgs, TReturn>(fnSource, args);
    return Promise.resolve(handle as PromiseLike<TReturn>);
  };
}
