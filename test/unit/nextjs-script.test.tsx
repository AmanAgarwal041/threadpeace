import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ThreadPeaceScript } from '../../src/integrations/nextjs/script.js';

describe('ThreadPeaceScript', () => {
  it('renders a <script> tag', () => {
    const html = renderToStaticMarkup(<ThreadPeaceScript />);
    expect(html).toMatch(/^<script/);
  });

  it('contains the snippet body', () => {
    const html = renderToStaticMarkup(<ThreadPeaceScript />);
    expect(html).toContain('__tp_q');
  });

  it('embeds forward config in the snippet', () => {
    const html = renderToStaticMarkup(
      <ThreadPeaceScript forward={['dataLayer.push', 'gtag']} />,
    );
    expect(html).toContain('dataLayer.push');
    expect(html).toContain('gtag');
  });

  it('does not include a src attribute', () => {
    const html = renderToStaticMarkup(<ThreadPeaceScript />);
    expect(html).not.toContain('src=');
  });
});
