# threadpeace — vanilla JS example

Demonstrates all three core APIs in a plain browser environment with no build step.

## What's covered

| File | Demonstrates |
|---|---|
| `index.html` | `type="threadpeace"` scripts — offloads the GA4/GTM loader and inline `gtag` config to a worker |
| `main.js` | `offload()` — wraps a heavy computation function; every call returns a `Promise` and runs off-thread |
| `main.js` | `task()` — long-running job with live progress bar, completion callback, and cancellation |
| `main.js` | Debug tooling — mounts the overlay and enables styled 🧵 Threadpeace console logs |

## Prerequisites

- Node.js 18+
- The threadpeace package built (`npm run build` from the repo root)

## Run

The example imports directly from `../../dist/`, so build the package first:

```bash
# from repo root
npm install
npm run build
```

Then serve the example folder (ES modules require HTTP — opening `index.html` directly won't work):

```bash
npx serve examples/vanilla-js
# → http://localhost:3000
```

Or with any other static file server:

```bash
npx http-server examples/vanilla-js -p 3000
python3 -m http.server 3000 --directory examples/vanilla-js
```

Open `http://localhost:3000` and use the two buttons to see the main thread stay responsive while work runs in a worker. The overlay should show workers, idle/busy state, queued work, and recent events; the console should include styled 🧵 Threadpeace event pills.

## Notes

- The Atomics fast path requires `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` headers. `npx serve` does not set these, so threadpeace will fall back to MessageChannel automatically and log a one-time warning. To test the Atomics path, use a server that sets those headers (see the repo README for Nginx/Express config).
- Replace `G-XXXXXXXXXXXX` in `index.html` with a real GA4 measurement ID to verify a `POST https://www.google-analytics.com/g/collect...` request in the Network tab.
