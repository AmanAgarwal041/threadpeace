'use client';

import { useEffect, useRef } from 'react';
import { attachLogger, mountDebugOverlay, type OverlayHandle } from 'threadpeace';
import { useThreadPeace } from 'threadpeace/next/client';

export function Providers({ children }: { children: React.ReactNode }) {
  const overlayRef = useRef<OverlayHandle | null>(null);

  // Initialises threadpeace once on the client — safe to call in any provider tree
  useThreadPeace({
    forward: ['dataLayer', 'gtag', 'fbq'],
    pool: { min: 1, max: 4 },
    debug: process.env.NODE_ENV === 'development',
  });

  useEffect(() => {
    if (process.env.NODE_ENV !== 'development') return;

    attachLogger();
    overlayRef.current = mountDebugOverlay({
      position: 'bottom-right',
      keyboard: 'Alt+D',
      maxEvents: 15,
    });

    return () => overlayRef.current?.teardown();
  }, []);

  return <>{children}</>;
}
