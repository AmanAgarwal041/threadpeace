import { describe, expect, it } from 'vitest';
import { getSnippet } from '../../src/scripts/snippet.js';

describe('getSnippet', () => {
  it('queues inline script elements so replay reads their final text', async () => {
    const script = document.createElement('script');
    script.type = 'threadpeace';
    document.body.appendChild(script);

    const snippet = getSnippet();

    // eslint-disable-next-line no-new-func
    new Function(snippet)();

    script.textContent = 'window.__inline_ran = true;';

    await Promise.resolve();

    const queue = (window as unknown as { __tp_q: Array<[string, { e?: HTMLScriptElement }]> }).__tp_q;
    expect(queue).toHaveLength(1);
    expect(queue[0][0]).toBe('__script__');
    expect(queue[0][1].e).toBe(script);
    expect(queue[0][1].e?.textContent).toBe('window.__inline_ran = true;');
    expect(script.hasAttribute('data-tp-queued')).toBe(false);
  });

  it('treats dataLayer.push forwarding as an array dataLayer bootstrap', () => {
    const snippet = getSnippet({ forward: ['dataLayer.push', 'gtag'] });

    // eslint-disable-next-line no-new-func
    new Function(snippet)();

    expect(Array.isArray((window as unknown as { dataLayer: unknown }).dataLayer)).toBe(true);
    expect(typeof (window as unknown as { gtag: unknown }).gtag).toBe('function');
  });
});
