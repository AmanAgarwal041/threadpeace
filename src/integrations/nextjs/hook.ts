'use client';

import { useEffect, useRef } from 'react';
import type { ThreadpeaceConfig } from '../../core/types.js';
import { injectSnippet } from '../../scripts/snippet.js';

/**
 * Client-side hook that initializes threadpeace once.
 * Use this in SPA setups (no SSR) or alongside ThreadPeaceScript when you
 * also need the full client-side init with a worker pool.
 *
 * @example
 * 'use client';
 * import { useThreadPeace } from 'threadpeace/next/client';
 *
 * export function Providers({ children }) {
 *   useThreadPeace({ forward: ['dataLayer', 'gtag'] });
 *   return <>{children}</>;
 * }
 */
export function useThreadPeace(config: ThreadpeaceConfig = {}): void {
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    injectSnippet(config);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
