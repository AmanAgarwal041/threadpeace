# threadpeace — Nuxt example

This is a runnable Nuxt 3 example for GA4/GTM script offloading, `offload()`, `task()`, the debug overlay, and styled 🧵 Threadpeace console logs.

## Run

Build the package first, then install and start the example:

```bash
# from repo root
npm install
npm run build

# then from this directory
cd examples/nuxt
npm install
npm run dev
# -> http://localhost:3000
```

Replace `G-XXXX` in `app.vue` with a real GA4 measurement ID, open DevTools, filter Network for `collect`, and reload. You should see a `POST https://www.google-analytics.com/g/collect...` request.

## Files

The app contains these files:

| File | Demonstrates |
|---|---|
| `nuxt.config.ts` | `getSnippet()` in Nuxt head and COOP/COEP route headers |
| `plugins/threadpeace.client.ts` | `injectSnippet()`, `attachLogger()`, and `mountDebugOverlay()` |
| `app.vue` | GA4/GTM `type="threadpeace"` scripts, `offload()`, `task()`, and pool stats |

```ts
// nuxt.config.ts
import { getSnippet } from 'threadpeace/snippet';

export default defineNuxtConfig({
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
```

```ts
// plugins/threadpeace.client.ts
import { attachLogger, mountDebugOverlay } from 'threadpeace';
import { injectSnippet } from 'threadpeace/snippet';

export default defineNuxtPlugin(() => {
  injectSnippet({
    pool: { min: 1, max: 4 },
    forward: ['dataLayer', 'gtag'],
    debug: import.meta.dev,
  });

  if (import.meta.dev) {
    attachLogger();
    mountDebugOverlay({ position: 'bottom-right', keyboard: 'Alt+D' });
  }
});
```

```vue
<!-- app.vue -->
<script setup lang="ts">
useHead({
  script: [
    {
      type: 'threadpeace',
      src: 'https://www.googletagmanager.com/gtag/js?id=G-XXXX',
      tagPosition: 'bodyClose',
    },
    {
      type: 'threadpeace',
      innerHTML: `
        window.dataLayer = window.dataLayer || [];
        function gtag(){ window.dataLayer.push(arguments); }
        gtag('js', new Date());
        gtag('config', 'G-XXXX');
      `,
      tagPosition: 'bodyClose',
    },
  ],
});
</script>

<template>
  <NuxtPage />
</template>
```

## Verify

Replace `G-XXXX` with a real GA4 measurement ID, open DevTools, filter Network for `collect`, and reload. You should see a `POST https://www.google-analytics.com/g/collect...` request. In development, the overlay shows worker/idle/busy/queued state and the console shows styled 🧵 Threadpeace event pills.
