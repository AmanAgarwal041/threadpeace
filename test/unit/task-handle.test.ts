import { describe, it, expect, vi } from 'vitest';
import { TaskHandle } from '../../src/task/task-handle.js';

describe('TaskHandle', () => {
  it('resolves via .then() when settled', async () => {
    const h = new TaskHandle<number>();
    setTimeout(() => h.settle(99), 0);
    expect(await h).toBe(99);
  });

  it('rejects via .then() when failed', async () => {
    const h = new TaskHandle<number>();
    setTimeout(() => h.fail(new Error('boom')), 0);
    await expect(h).rejects.toThrow('boom');
  });

  it('emits complete event', async () => {
    const h = new TaskHandle<string>();
    const cb = vi.fn();
    h.on('complete', cb);
    h.settle('done');
    expect(cb).toHaveBeenCalledWith('done');
  });

  it('emits error event', () => {
    const h = new TaskHandle<string>();
    const cb = vi.fn();
    h.on('error', cb);
    // Suppress unhandled rejection from the internal deferred
    h.then(null, () => {});
    const err = new Error('fail');
    h.fail(err);
    expect(cb).toHaveBeenCalledWith(err);
  });

  it('emits progress event', () => {
    const h = new TaskHandle<void>();
    const cb = vi.fn();
    h.on('progress', cb);
    h.progress(0.5, { extra: true });
    expect(cb).toHaveBeenCalledWith(0.5, { extra: true });
  });

  it('supports chained .on() calls', () => {
    const h = new TaskHandle<number>();
    const a = vi.fn();
    const b = vi.fn();
    h.on('complete', a).on('complete', b);
    h.settle(1);
    expect(a).toHaveBeenCalled();
    expect(b).toHaveBeenCalled();
  });

  it('.off() removes a listener', () => {
    const h = new TaskHandle<number>();
    const cb = vi.fn();
    h.on('complete', cb).off('complete', cb);
    h.settle(1);
    expect(cb).not.toHaveBeenCalled();
  });

  it('.cancel() rejects the promise with CancelledError', async () => {
    const h = new TaskHandle<number>();
    const p = h.then(null, (e: Error) => e.message);
    h.cancel();
    expect(await p).toMatch(/cancelled/i);
  });

  it('ignores settle after cancel', () => {
    const h = new TaskHandle<number>();
    const cb = vi.fn();
    h.on('complete', cb);
    h.then(null, () => {}); // suppress unhandled rejection from cancel
    h.cancel();
    h.settle(1);
    expect(cb).not.toHaveBeenCalled();
  });

  it('cancel() is a no-op after settle (prevents double-release)', () => {
    const h = new TaskHandle<number>();
    const cancelFn = vi.fn();
    h.setCancelFn(cancelFn);
    h.settle(42);
    h.cancel(); // e.g. called from React cleanup after task already completed
    expect(cancelFn).not.toHaveBeenCalled();
  });

  it('cancel() is a no-op after fail (prevents double-release)', () => {
    const h = new TaskHandle<number>();
    const cancelFn = vi.fn();
    h.setCancelFn(cancelFn);
    h.then(null, () => {}); // suppress unhandled rejection
    h.on('error', () => {}); // suppress listener rejection
    h.fail(new Error('oops'));
    h.cancel();
    expect(cancelFn).not.toHaveBeenCalled();
  });

  it('isCancelled() returns true after cancel, false otherwise', () => {
    const h = new TaskHandle<number>();
    expect(h.isCancelled()).toBe(false);
    h.then(null, () => {});
    h.cancel();
    expect(h.isCancelled()).toBe(true);
  });
});
