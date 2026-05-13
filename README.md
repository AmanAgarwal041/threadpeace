<div align="center">
  <img src="https://raw.githubusercontent.com/AmanAgarwal041/threadpeace/5153acacf5d6420d1ec59d41b78cc07c1013fa12/assets/header.svg" alt="threadpeace" height="88" />
  <p>Move third-party scripts and heavy frontend logic off the main thread.<br/>One attribute change. One function call. Zero compromises.</p>

  [![npm](https://img.shields.io/npm/v/threadpeace?color=6366f1&labelColor=0a0a0b&label=npm)](https://www.npmjs.com/package/threadpeace)
  [![npm downloads](https://img.shields.io/npm/dm/threadpeace?color=a855f7&labelColor=0a0a0b)](https://www.npmjs.com/package/threadpeace)
  [![bundle size](https://img.shields.io/bundlephobia/minzip/threadpeace?color=22d3ee&labelColor=0a0a0b&label=gzipped)](https://bundlephobia.com/package/threadpeace)
  [![license](https://img.shields.io/npm/l/threadpeace?color=4ade80&labelColor=0a0a0b)](./LICENSE)
  [![docs](https://img.shields.io/badge/docs-threadpeace.amanagarwal.xyz-6366f1?labelColor=0a0a0b)](https://threadpeace.amanagarwal.xyz)
</div>

---

## Why threadpeace?

Third-party analytics scripts (GTM, GA, Amplitude, Pixel) and CPU-heavy frontend logic both compete for the main thread — causing jank, high Total Blocking Time, and poor Core Web Vitals. threadpeace solves both:

- **Script offloading** — change `type` on a `<script>` tag, the rest is automatic
- **Function offloading** — wrap a function with `offload()`, call it exactly the same way
- **Task events** — real-time progress, completion, and error events
- **Worker pool** — automatic pooling with configurable concurrency and strategies
- **Debug overlay** — live in-browser panel for worker/task monitoring

```bash
npm install threadpeace
```

---

## Quick start

### Script offloading — GA4/GTM in a worker

```html
<!-- Before -->
<script src="https://www.googletagmanager.com/gtag/js?id=G-XXXX"></script>

<!-- After -->
<script type="threadpeace" src="https://www.googletagmanager.com/gtag/js?id=G-XXXX"></script>
```

Add the bootstrap snippet before any `type="threadpeace"` scripts. For GA4, forward `dataLayer` and `gtag`:

```ts
import { injectSnippet } from 'threadpeace/snippet';
injectSnippet({ forward: ['dataLayer', 'gtag'] });
```

Then keep the normal GA config script, but run it as `type="threadpeace"` too:

```html
<script type="threadpeace">
  window.dataLayer = window.dataLayer || [];
  function gtag(){ window.dataLayer.push(arguments); }
  gtag('js', new Date());
  gtag('config', 'G-XXXX');
</script>
```

### Function offloading

```ts
import { init, offload } from 'threadpeace';

init({ pool: { min: 1, max: 4 } });

const processRows = offload((rows: number[]): number => {
  return rows.reduce((acc, n) => acc + n * n, 0);
});

const result = await processRows(myLargeArray); // runs in a worker
```

### Task with progress + cancellation

```ts
import { task } from 'threadpeace';

const handle = task(
  (count: number) => {
    for (let i = 0; i < count; i++) {
      heavyWork(i);
      report(i / count); // built-in — no import needed
    }
    return { total: count };
  },
  [10_000],
);

handle
  .on('progress', (pct) => progressBar.set(pct))
  .on('complete', (result) => showDashboard(result))
  .on('error', (err) => handleError(err));

handle.cancel(); // safe to call at any time

// Or just await:
const result = await handle;
```

### Debug overlay + console logger

```ts
import { attachLogger, mountDebugOverlay } from 'threadpeace';

if (import.meta.env.DEV) {
  mountDebugOverlay({ position: 'bottom-right', keyboard: 'Alt+D' });
  attachLogger(); // logs styled 🧵 Threadpeace event pills to DevTools
}
```

---

## How it compares

| Feature | 🧵 threadpeace | Partytown | Comlink | workerize | workerpool |
|---|:---:|:---:|:---:|:---:|:---:|
| Script offloading (third-party) | ✅ | ✅ | — | — | — |
| Function offloading | ✅ | — | ✅ | ✅ | ✅ |
| Worker pool (min/max/strategies) | ✅ | — | — | — | ✅ |
| Progress events | ✅ | — | — | — | ✅ |
| Cancellation | ✅ | — | — | — | ✅ |
| Module proxy | ✅ | — | ✅ | — | ✅ |
| DOM proxy (window/document) | ✅ | ✅ | — | — | — |
| Debug overlay | ✅ | — | — | — | — |
| TypeScript-first | ✅ | partial | ✅ | ✅ | ✅ |
| Zero runtime dependencies | ✅ | — | ✅ | ✅ | — |
| Bundle size (gzipped) | ~15 KB | ~17 KB | ~2 KB | ~1 KB | ~14 KB |

> **Partytown** solves script offloading only. **Comlink** is a lightweight RPC bridge with no pool or events. **workerize** requires Webpack and has no pool. **workerpool** is Node.js-first with no script offloading or debug tooling.

---

## Third-party script compatibility

| Script | Status | Notes |
|---|---|---|
| Google Tag Manager | ✅ Works | Add `dataLayer` to `forward[]` |
| Google Analytics (GA4) | ✅ Works | — |
| Amplitude | ✅ Works | — |
| TikTok Pixel | ✅ Works | — |
| Twitter/X Pixel | ✅ Works | — |
| Chartbeat | ✅ Works | Enable `noCookies` mode |
| Facebook Pixel | ⚠️ Needs proxy | Requires a CORS reverse proxy — see [docs](https://threadpeace.amanagarwal.xyz/features/script-offloading#cors-proxy) |
| Sovrn / Ad-tech | 🧪 Experimental | Start with `loadOnMainThread: [/sovrn/]` |

---

## Next.js

```bash
npm install threadpeace
```

```js
// next.config.js
const { withThreadPeace } = require('threadpeace/next');
module.exports = withThreadPeace({}, { forward: ['dataLayer', 'gtag', 'fbq'] });
```

```tsx
// app/layout.tsx
import { ThreadPeaceScript } from 'threadpeace/next';
import { Providers } from './providers';

export default function RootLayout({ children }) {
  return (
    <html>
      <head>
        <ThreadPeaceScript forward={['dataLayer', 'gtag']} />
      </head>
      <body>
        <Providers>{children}</Providers>
        <script type="threadpeace" src="https://www.googletagmanager.com/gtag/js?id=G-XXXX" />
        <script type="threadpeace">{`
          window.dataLayer = window.dataLayer || [];
          function gtag(){ window.dataLayer.push(arguments); }
          gtag('js', new Date());
          gtag('config', 'G-XXXX');
        `}</script>
      </body>
    </html>
  );
}
```

```tsx
// app/providers.tsx
'use client';

import { useThreadPeace } from 'threadpeace/next/client';

export function Providers({ children }) {
  useThreadPeace({ forward: ['dataLayer', 'gtag'] });
  return <>{children}</>;
}
```

Place `ThreadPeaceScript` in `<head>`, but place the `type="threadpeace"` analytics scripts in `<body>` after your app. The snippet uses non-DOM markers, so it does not add `data-*` attributes that would trigger React hydration warnings.

---

## Package exports

| Import | Contents |
|---|---|
| `threadpeace` | `init`, `offload`, `task`, `module`, `debugBus`, `getPoolStats`, `mountDebugOverlay`, `attachLogger` |
| `threadpeace/next` | `withThreadPeace`, `ThreadPeaceScript` |
| `threadpeace/next/client` | `useThreadPeace` |
| `threadpeace/snippet` | `getSnippet`, `injectSnippet` |

---

## Documentation

Full docs at **[threadpeace.amanagarwal.xyz](https://threadpeace.amanagarwal.xyz)**

- [Getting Started](https://threadpeace.amanagarwal.xyz/getting-started)
- [Configuration](https://threadpeace.amanagarwal.xyz/configuration)
- [Script Offloading](https://threadpeace.amanagarwal.xyz/features/script-offloading)
- [Task Events & Progress](https://threadpeace.amanagarwal.xyz/features/task-events)
- [Debug Overlay](https://threadpeace.amanagarwal.xyz/debug/overlay)
- [Next.js Integration](https://threadpeace.amanagarwal.xyz/integrations/nextjs)
- [Nuxt Integration](https://threadpeace.amanagarwal.xyz/integrations/nuxt)
- [Svelte / SvelteKit Integration](https://threadpeace.amanagarwal.xyz/integrations/svelte)
- [Comparison](https://threadpeace.amanagarwal.xyz/comparison)

---

## License

MIT © [Aman Agarwal](https://github.com/AmanAgarwal041)
