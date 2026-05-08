import type { ThreadpeaceConfig } from '../../core/types.js';

// Minimal subset of next.config.js shape needed for withThreadPeace
interface NextHeader {
  key: string;
  value: string;
}

interface NextHeaderRule {
  source: string;
  headers: NextHeader[];
}

interface NextConfig {
  headers?: () => Promise<NextHeaderRule[]>;
  env?: Record<string, string>;
  [key: string]: unknown;
}

/**
 * Wraps your next.config.js to add the HTTP headers required for
 * SharedArrayBuffer/Atomics (the threadpeace fast communication path).
 *
 * @example
 * // next.config.js
 * const { withThreadPeace } = require('threadpeace/next');
 * module.exports = withThreadPeace({}, { forward: ['dataLayer.push'] });
 */
export function withThreadPeace(
  nextConfig: NextConfig = {},
  threadpeaceOptions: ThreadpeaceConfig = {},
): NextConfig {
  const existingHeaders = nextConfig.headers;

  return {
    ...nextConfig,

    async headers(): Promise<NextHeaderRule[]> {
      const base = existingHeaders ? await existingHeaders() : [];
      return [
        ...base,
        {
          // Apply to all routes — required for crossOriginIsolated = true
          source: '/(.*)',
          headers: [
            { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
            { key: 'Cross-Origin-Embedder-Policy', value: 'require-corp' },
          ],
        },
      ];
    },

    env: {
      ...nextConfig.env,
      // Serialize threadpeace config so the client-side init can read it
      NEXT_PUBLIC_THREADPEACE_CONFIG: JSON.stringify(threadpeaceOptions),
    },
  };
}
