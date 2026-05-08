import { describe, it, expect } from 'vitest';
import { ProxyValueCache, STATIC_KEYS, NON_BLOCKING_METHODS } from '../../src/proxy/cache.js';

describe('ProxyValueCache', () => {
  it('stores and retrieves values', () => {
    const cache = new ProxyValueCache();
    cache.set('foo', 42);
    expect(cache.get('foo')).toEqual({ hit: true, value: 42 });
  });

  it('returns hit=false for missing keys', () => {
    const cache = new ProxyValueCache();
    expect(cache.get('missing')).toEqual({ hit: false, value: undefined });
  });

  it('invalidates entries', () => {
    const cache = new ProxyValueCache();
    cache.set('key', 1);
    cache.invalidate('key');
    expect(cache.has('key')).toBe(false);
  });
});

describe('STATIC_KEYS', () => {
  it('contains navigator.userAgent', () => {
    expect(STATIC_KEYS.has('navigator.userAgent')).toBe(true);
  });

  it('contains document.referrer', () => {
    expect(STATIC_KEYS.has('document.referrer')).toBe(true);
  });
});

describe('NON_BLOCKING_METHODS', () => {
  it('contains addEventListener', () => {
    expect(NON_BLOCKING_METHODS.has('addEventListener')).toBe(true);
  });
});
