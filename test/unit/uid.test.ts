import { describe, it, expect } from 'vitest';
import { uid } from '../../src/utils/uid.js';

describe('uid', () => {
  it('generates unique strings', () => {
    const ids = new Set(Array.from({ length: 1000 }, () => uid()));
    expect(ids.size).toBe(1000);
  });

  it('starts with tp_ prefix', () => {
    expect(uid()).toMatch(/^tp_/);
  });
});
