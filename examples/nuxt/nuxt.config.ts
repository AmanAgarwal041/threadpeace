import { getSnippet } from 'threadpeace/snippet';

export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  devtools: { enabled: true },
  app: {
    head: {
      script: [
        {
          innerHTML: getSnippet({
            forward: ['dataLayer', 'gtag'],
            debug: process.env.NODE_ENV === 'development',
          }),
        },
      ],
    },
  },
  routeRules: {
    '/**': {
      headers: {
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Embedder-Policy': 'require-corp',
      },
    },
  },
});
