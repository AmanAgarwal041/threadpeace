import type { ThreadpeaceConfig } from '../core/types.js';

type ScriptQueueEntry = { src?: string; inline?: string };

const queue: ScriptQueueEntry[] = [];
let workerReady = false;
let dispatchScript: ((entry: ScriptQueueEntry) => void) | null = null;
let observer: MutationObserver | null = null;

function shouldRunOnMainThread(src: string, patterns: RegExp[]): boolean {
  return patterns.some((p) => p.test(src));
}

function processScript(el: HTMLScriptElement, config: ThreadpeaceConfig): void {
  // Skip already-processed elements (marked by inline snippet or a prior processScript call)
  const marker = el as HTMLScriptElement & { __tpQueued?: number; __tpProcessed?: number };
  if (marker.__tpQueued || marker.__tpProcessed) return;
  marker.__tpProcessed = 1;

  const src = el.getAttribute('src') ?? '';
  const patterns = config.loadOnMainThread ?? [];

  // Escape hatch: run on main thread if matches loadOnMainThread patterns
  if (src && shouldRunOnMainThread(src, patterns)) {
    if (config.debug) {
      console.log(`[threadpeace] Running on main thread (loadOnMainThread match): ${src}`);
    }
    const fallback = document.createElement('script');
    fallback.src = config.resolveUrl ? config.resolveUrl(src) : src;
    el.parentNode?.insertBefore(fallback, el);
    el.remove();
    return;
  }

  const entry: ScriptQueueEntry = src
    ? { src: config.resolveUrl ? config.resolveUrl(src) : src }
    : { inline: el.textContent ?? '' };

  if (config.debug) {
    console.log(`[threadpeace] Queued script for worker:`, entry.src ?? '(inline)');
  }

  if (workerReady && dispatchScript) {
    dispatchScript(entry);
  } else {
    queue.push(entry);
  }
}

export function setupInterceptor(
  config: ThreadpeaceConfig,
  dispatch: (entry: ScriptQueueEntry) => void,
): void {
  // Guard against React Strict Mode double-invocation and other double-init scenarios.
  // A second call would create a duplicate MutationObserver and re-process scripts.
  if (observer) return;

  dispatchScript = dispatch;

  // Process already-present scripts not yet picked up by the inline snippet
  document.querySelectorAll<HTMLScriptElement>('script[type="threadpeace"]').forEach((el) => {
    processScript(el, config);
  });

  // Watch for dynamically injected scripts
  observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (
          node instanceof HTMLScriptElement &&
          node.type === 'threadpeace'
        ) {
          processScript(node, config);
        }
      }
    }
  });

  observer.observe(document.documentElement, { childList: true, subtree: true });
}

export function flushQueue(dispatch: (entry: ScriptQueueEntry) => void): void {
  workerReady = true;
  dispatchScript = dispatch;
  for (const entry of queue.splice(0)) {
    dispatch(entry);
  }
}

/** Disconnect the MutationObserver and reset state — used in tests and SSR teardown. */
export function resetInterceptor(): void {
  observer?.disconnect();
  observer = null;
  workerReady = false;
  dispatchScript = null;
  queue.length = 0;
}

export type { ScriptQueueEntry };
