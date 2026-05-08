import { describe, it, expect, vi, afterEach } from 'vitest';
import { detectCommsStrategy } from '../../src/comms/detect.js';

describe('detectCommsStrategy', () => {
  afterEach(() => vi.restoreAllMocks());

  it('returns message-channel when preference is explicit', () => {
    expect(detectCommsStrategy('message-channel')).toBe('message-channel');
  });

  it('returns atomics when preference is atomics and env supports it', () => {
    vi.stubGlobal('SharedArrayBuffer', class {});
    vi.stubGlobal('Atomics', {});
    vi.stubGlobal('crossOriginIsolated', true);
    expect(detectCommsStrategy('atomics')).toBe('atomics');
  });

  it('falls back to message-channel when atomics requested but unavailable', () => {
    vi.stubGlobal('SharedArrayBuffer', undefined);
    vi.stubGlobal('crossOriginIsolated', false);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(detectCommsStrategy('atomics')).toBe('message-channel');
    expect(warnSpy).toHaveBeenCalled();
  });

  it('auto-selects message-channel when not crossOriginIsolated', () => {
    vi.stubGlobal('crossOriginIsolated', false);
    expect(detectCommsStrategy('auto')).toBe('message-channel');
  });
});
