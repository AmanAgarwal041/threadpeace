import { describe, it, expect, afterEach } from 'vitest';
import '../../test/worker-polyfill.js';
import { debugBus, type DebugEvent } from '../../src/debug/debug-bus.js';
import { task } from '../../src/task/task.js';
import { resetTaskPool } from '../../src/task/pool-singleton.js';

afterEach(() => {
  debugBus.clear();
  resetTaskPool();
});

function collect(types: DebugEvent['type'][]): DebugEvent[] {
  const events: DebugEvent[] = [];
  for (const type of types) {
    debugBus.on(type, (e) => events.push(e));
  }
  return events;
}

describe('debug events — task lifecycle', () => {
  it('emits task:run and task:complete for a successful task', async () => {
    const events = collect(['task:run', 'task:complete']);

    await task((a: number, b: number) => a + b, [2, 3]);

    const types = events.map((e) => e.type);
    expect(types).toContain('task:run');
    expect(types).toContain('task:complete');
  });

  it('task:complete carries a non-negative durationMs', async () => {
    const events = collect(['task:complete']);

    await task((n: number) => n * 2, [5]);

    const complete = events.find((e) => e.type === 'task:complete') as Extract<
      DebugEvent,
      { type: 'task:complete' }
    >;
    expect(complete).toBeDefined();
    expect(complete.durationMs).toBeGreaterThanOrEqual(0);
  });

  it('emits task:progress events', async () => {
    const events = collect(['task:progress']);

    await task(() => {
      report(0.5);
      return 'done';
    }, []);

    const progress = events.filter((e) => e.type === 'task:progress') as Extract<
      DebugEvent,
      { type: 'task:progress' }
    >[];
    expect(progress.length).toBeGreaterThan(0);
    expect(progress[0].pct).toBe(0.5);
  });

  it('emits task:error when the worker throws', async () => {
    const events = collect(['task:error']);

    await task(() => {
      throw new Error('boom');
    }, []).then(null, () => {});

    const err = events.find((e) => e.type === 'task:error') as Extract<
      DebugEvent,
      { type: 'task:error' }
    >;
    expect(err).toBeDefined();
    expect(err.message).toContain('boom');
  });

  it('emits task:cancel on handle.cancel()', async () => {
    const events = collect(['task:cancel']);

    const handle = task((n: number) => n, [1]);
    handle.cancel();
    await handle.then(null, () => {});

    expect(events.some((e) => e.type === 'task:cancel')).toBe(true);
  });

  it('emits worker:spawn when the pool first creates a worker', async () => {
    const events = collect(['worker:spawn']);
    await task((x: number) => x, [42]);
    expect(events.some((e) => e.type === 'worker:spawn')).toBe(true);
  });
});
