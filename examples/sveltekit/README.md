# threadpeace — SvelteKit example

This is a runnable SvelteKit example for GA4/GTM script offloading, `offload()`, `task()`, the debug overlay, and styled 🧵 Threadpeace console logs.

## Run

Build the package first, then install and start the example:

```bash
# from repo root
npm install
npm run build

# then from this directory
cd examples/sveltekit
npm install
npm run dev
# -> http://localhost:5173
```

Replace `G-XXXX` in `src/routes/+layout.svelte` with a real GA4 measurement ID, open DevTools, filter Network for `collect`, and reload. You should see a `POST https://www.google-analytics.com/g/collect...` request.

## Files

The app contains these files:

| File | Demonstrates |
|---|---|
| `src/routes/+layout.svelte` | `injectSnippet()`, GA4/GTM `type="threadpeace"` scripts, overlay, and logger |
| `src/routes/+page.svelte` | `offload()`, `task()`, cancellation, progress, and pool stats |
| `src/hooks.server.ts` | COOP/COEP headers for the Atomics fast path |

```svelte
<!-- src/routes/+layout.svelte -->
<script lang="ts">
  import { browser, dev } from '$app/environment';
  import { onMount } from 'svelte';
  import { attachLogger, mountDebugOverlay } from 'threadpeace';
  import { injectSnippet } from 'threadpeace/snippet';

  const scriptTag = 'script';
  const gtagConfig = `
    window.dataLayer = window.dataLayer || [];
    function gtag(){ window.dataLayer.push(arguments); }
    gtag('js', new Date());
    gtag('config', 'G-XXXX');
  `;

  onMount(() => {
    injectSnippet({
      pool: { min: 1, max: 4 },
      forward: ['dataLayer', 'gtag'],
      debug: dev,
    });

    if (dev) {
      attachLogger();
      mountDebugOverlay({ position: 'bottom-right', keyboard: 'Alt+D' });
    }
  });
</script>

<slot />

{#if browser}
  <svelte:element this={scriptTag} type="threadpeace" src="https://www.googletagmanager.com/gtag/js?id=G-XXXX" />
  <svelte:element this={scriptTag} type="threadpeace">{gtagConfig}</svelte:element>
{/if}
```

```ts
// src/hooks.server.ts
import type { Handle } from '@sveltejs/kit';

export const handle: Handle = async ({ event, resolve }) => {
  const response = await resolve(event);
  response.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  response.headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
  return response;
};
```

## Verify

Replace `G-XXXX` with a real GA4 measurement ID, open DevTools, filter Network for `collect`, and reload. You should see a `POST https://www.google-analytics.com/g/collect...` request. In development, the overlay shows worker/idle/busy/queued state and the console shows styled 🧵 Threadpeace event pills.
