'use client';

import { useThreadPeace } from 'threadpeace/next/client';

export function Providers({ children }: { children: React.ReactNode }) {
  // Initialises threadpeace once on the client — safe to call in any provider tree
  useThreadPeace({
    forward: ['dataLayer', 'gtag', 'fbq'],
    pool: { min: 1, max: 4 },
    debug: process.env.NODE_ENV === 'development',
  });

  return <>{children}</>;
}
