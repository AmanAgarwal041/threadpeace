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
    mountDebugOverlay({
      position: 'bottom-right',
      keyboard: 'Alt+D',
    });
  }
});
