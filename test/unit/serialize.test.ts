import { describe, it, expect } from 'vitest';
import {
  serializeForTransfer,
  deserializeFromTransfer,
} from '../../src/proxy/serialize.js';

describe('serialize', () => {
  it('passes through primitives unchanged', () => {
    expect(serializeForTransfer(42)).toBe(42);
    expect(serializeForTransfer('hello')).toBe('hello');
    expect(serializeForTransfer(true)).toBe(true);
    expect(serializeForTransfer(null)).toBe(null);
    expect(serializeForTransfer(undefined)).toBe(undefined);
  });

  it('serializes plain objects', () => {
    const obj = { a: 1, b: 'two', c: [3, 4] };
    const serialized = serializeForTransfer(obj) as typeof obj;
    expect(serialized).toEqual(obj);
  });

  it('strips function properties', () => {
    const obj = { a: 1, fn: () => 'should be stripped' };
    const serialized = serializeForTransfer(obj) as Record<string, unknown>;
    expect(serialized.a).toBe(1);
    expect(serialized.fn).toBeUndefined();
  });

  it('handles nested arrays', () => {
    const arr = [[1, 2], [3, 4]];
    expect(serializeForTransfer(arr)).toEqual([[1, 2], [3, 4]]);
  });

  it('round-trips plain objects', () => {
    const obj = { x: 10, nested: { y: 20 } };
    expect(deserializeFromTransfer(serializeForTransfer(obj))).toEqual(obj);
  });
});
