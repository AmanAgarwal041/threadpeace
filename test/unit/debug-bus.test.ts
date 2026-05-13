import { describe, it, expect, vi, afterEach } from 'vitest';
import { debugBus } from '../../src/debug/debug-bus.js';

afterEach(() => debugBus.clear());

describe('debugBus', () => {
  it('delivers events to listeners by type', () => {
    const fn = vi.fn();
    debugBus.on('worker:spawn', fn);
    debugBus.emit({ type: 'worker:spawn', workerId: 'abc123' });
    expect(fn).toHaveBeenCalledOnce();
    expect(fn).toHaveBeenCalledWith({ type: 'worker:spawn', workerId: 'abc123' });
  });

  it('does not deliver events to listeners of a different type', () => {
    const fn = vi.fn();
    debugBus.on('task:complete', fn);
    debugBus.emit({ type: 'worker:spawn', workerId: 'abc123' });
    expect(fn).not.toHaveBeenCalled();
  });

  it('supports multiple listeners on the same type', () => {
    const a = vi.fn();
    const b = vi.fn();
    debugBus.on('task:run', a);
    debugBus.on('task:run', b);
    debugBus.emit({ type: 'task:run', taskId: 't1', workerId: 'w1' });
    expect(a).toHaveBeenCalledOnce();
    expect(b).toHaveBeenCalledOnce();
  });

  it('off() unsubscribes a specific listener', () => {
    const fn = vi.fn();
    debugBus.on('task:cancel', fn);
    debugBus.off('task:cancel', fn);
    debugBus.emit({ type: 'task:cancel', taskId: 't1' });
    expect(fn).not.toHaveBeenCalled();
  });

  it('on() returns an unsubscribe function', () => {
    const fn = vi.fn();
    const unsub = debugBus.on('task:error', fn);
    unsub();
    debugBus.emit({ type: 'task:error', taskId: 't1', workerId: 'w1', message: 'oops' });
    expect(fn).not.toHaveBeenCalled();
  });

  it('is a no-op when emitting with no listeners', () => {
    expect(() =>
      debugBus.emit({ type: 'task:complete', taskId: 't1', workerId: 'w1', durationMs: 10 }),
    ).not.toThrow();
  });

  it('clear() removes all listeners', () => {
    const fn = vi.fn();
    debugBus.on('worker:terminate', fn);
    debugBus.clear();
    debugBus.emit({ type: 'worker:terminate', workerId: 'w1' });
    expect(fn).not.toHaveBeenCalled();
  });

  it('keeps recent event history for late subscribers', () => {
    debugBus.emit({ type: 'task:queue', taskId: 'script:1:inline' });
    debugBus.emit({
      type: 'task:complete',
      taskId: 'script:1:inline',
      workerId: 'script_worker',
      durationMs: 12,
    });

    expect(debugBus.getHistory()).toEqual([
      { type: 'task:queue', taskId: 'script:1:inline' },
      {
        type: 'task:complete',
        taskId: 'script:1:inline',
        workerId: 'script_worker',
        durationMs: 12,
      },
    ]);
  });

  it('clear() removes event history', () => {
    debugBus.emit({ type: 'task:queue', taskId: 't1' });
    debugBus.clear();
    expect(debugBus.getHistory()).toEqual([]);
  });
});
