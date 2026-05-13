# threadpeace — Next.js example

Shows all three Next.js integration patterns: App Router, Pages Router, and a client-side SPA hook.

## What's covered

| File | Demonstrates |
|---|---|
| `next.config.js` | `withThreadPeace()` — adds COOP/COEP headers required for the Atomics fast path and serializes threadpeace config into `NEXT_PUBLIC_THREADPEACE_CONFIG` |
| `app/layout.tsx` | App Router — early `ThreadPeaceScript` in `<head>` + GA4/GTM scripts offloaded from `<body>` |
| `app/page.tsx` | Client component — `offload()` and `task()` with React state and progress |
| `pages/_document.tsx` | Pages Router alternative — `ThreadPeaceScript` in `<Head>` |
| `providers.tsx` | Client runtime init — `useThreadPeace`, debug overlay, and styled 🧵 console logger |

## Prerequisites

- Node.js 18+
- The threadpeace package built (`npm run build` from the repo root)

## Run

Build the package first, then install and start the example:

```bash
# from repo root
npm install
npm run build

# then from this directory
cd examples/nextjs
npm install
npm run dev
# → http://localhost:3000
```

`withThreadPeace()` in `next.config.js` automatically adds the COOP/COEP headers, so the Atomics fast path is active with no extra server config.

To verify the GA4/GTM worker path, open DevTools, filter the Network tab for `collect`, and reload. A real measurement ID should produce a `POST https://www.google-analytics.com/g/collect...` request shortly after page load. In development, the floating debug overlay should show workers, idle/busy counts, queued work, and recent events; the console should include styled 🧵 Threadpeace event pills.

## Switching between App Router and Pages Router

The example ships with both patterns side by side. By default Next.js routes from `app/` take priority.

To test the Pages Router pattern:
1. Delete or rename the `app/` directory.
2. Create `pages/index.tsx` with your page component.
3. `pages/_document.tsx` already has `ThreadPeaceScript` wired up.

## SPA / client-side only init

If you're not using `app/layout.tsx` or `pages/_document.tsx` (e.g. a pure client bundle), wrap your tree with the `Providers` component from `providers.tsx`:

```tsx
// app/layout.tsx or pages/_app.tsx
import { Providers } from '../providers';

export default function Layout({ children }) {
  return <Providers>{children}</Providers>;
}
```

`useThreadPeace` calls `injectSnippet()` once on mount and is a no-op on the server. The example keeps `type="threadpeace"` analytics scripts in `<body>` after the app tree, and threadpeace uses internal markers rather than `data-*` attributes, avoiding React hydration warnings such as `Extra attributes from the server: data-tp-queued`.
