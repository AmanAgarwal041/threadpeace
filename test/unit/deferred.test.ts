import { describe, it, expect } from 'vitest';
import { deferred } from '../../src/utils/deferred.js';

describe('deferred', () => {
  it('resolves with a value', async () => {
    const d = deferred<number>();
    d.resolve(42);
    expect(await d.promise).toBe(42);
  });

  it('rejects with an error', async () => {
    const d = deferred<number>();
    d.reject(new Error('fail'));
    await expect(d.promise).rejects.toThrow('fail');
  });
});
