import { describe, it, expect, vi } from 'vitest';
import { task } from '../../src/task/task.js';
import { offload } from '../../src/task/offload.js';

describe('task() integration', () => {
  it('runs a function off the main thread and returns result', async () => {
    const result = await task((a: number, b: number) => a + b, [3, 4]);
    expect(result).toBe(7);
  });

  it('handles async functions', async () => {
    const result = await task(async (n: number) => {
      return n * n;
    }, [9]);
    expect(result).toBe(81);
  });

  it('emits progress events', async () => {
    const pcts: number[] = [];

    await new Promise<void>((resolve, reject) => {
      task(
        function (count: number) {
          for (let i = 0; i <= count; i++) {
            // @ts-ignore — report is injected into worker scope
            report(i / count);
          }
          return 'done';
        },
        [5],
      )
        .on('progress', (pct) => pcts.push(pct))
        .on('complete', () => resolve())
        .on('error', reject);
    });

    expect(pcts.length).toBeGreaterThan(0);
    expect(pcts[pcts.length - 1]).toBeCloseTo(1.0);
  });

  it('emits complete event', async () => {
    const cb = vi.fn();
    await new Promise<void>((resolve, reject) => {
      task((x: number) => x * 2, [21])
        .on('complete', (v) => { cb(v); resolve(); })
        .on('error', reject);
    });
    expect(cb).toHaveBeenCalledWith(42);
  });

  it('emits error event on thrown exception', async () => {
    const errCb = vi.fn();
    await new Promise<void>((resolve) => {
      task(() => { throw new Error('intentional'); }, [])
        .on('error', (e) => { errCb(e.message); resolve(); });
    });
    expect(errCb).toHaveBeenCalledWith('intentional');
  });

  it('is awaitable like a Promise', async () => {
    const result = await task((n: number) => n + 1, [10]);
    expect(result).toBe(11);
  });
});

describe('offload() integration', () => {
  it('wraps a function for repeated async execution', async () => {
    const double = offload((n: number) => n * 2);
    expect(await double(5)).toBe(10);
    expect(await double(7)).toBe(14);
  });

  it('handles concurrent invocations', async () => {
    const square = offload((n: number) => n * n);
    const [a, b, c] = await Promise.all([square(2), square(3), square(4)]);
    expect(a).toBe(4);
    expect(b).toBe(9);
    expect(c).toBe(16);
  });
});
