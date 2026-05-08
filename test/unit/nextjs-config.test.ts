import { describe, it, expect } from 'vitest';
import { withThreadPeace } from '../../src/integrations/nextjs/config.js';

describe('withThreadPeace', () => {
  it('preserves existing next config keys', async () => {
    const result = withThreadPeace({ reactStrictMode: true });
    expect(result.reactStrictMode).toBe(true);
  });

  it('adds COOP and COEP headers', async () => {
    const result = withThreadPeace({});
    const headers = await result.headers!();
    const rule = headers.find((r) => r.source === '/(.*)');
    expect(rule).toBeDefined();
    const keys = rule!.headers.map((h) => h.key);
    expect(keys).toContain('Cross-Origin-Opener-Policy');
    expect(keys).toContain('Cross-Origin-Embedder-Policy');
    const coep = rule!.headers.find((h) => h.key === 'Cross-Origin-Embedder-Policy')!;
    expect(coep.value).toBe('require-corp');
  });

  it('merges with existing headers', async () => {
    const existing = [{ source: '/api/(.*)', headers: [{ key: 'X-Custom', value: '1' }] }];
    const result = withThreadPeace({
      async headers() { return existing; },
    });
    const all = await result.headers!();
    expect(all.some((r) => r.source === '/api/(.*)')).toBe(true);
    expect(all.some((r) => r.source === '/(.*)')).toBe(true);
  });

  it('serializes threadpeace config into env', () => {
    const result = withThreadPeace({}, { forward: ['dataLayer.push'], debug: true });
    const cfg = JSON.parse(result.env!.NEXT_PUBLIC_THREADPEACE_CONFIG!);
    expect(cfg.forward).toEqual(['dataLayer.push']);
    expect(cfg.debug).toBe(true);
  });

  it('merges with existing env', () => {
    const result = withThreadPeace({ env: { EXISTING: 'val' } }, {});
    expect(result.env!.EXISTING).toBe('val');
    expect(result.env!.NEXT_PUBLIC_THREADPEACE_CONFIG).toBeDefined();
  });
});
