import type { Envelope, DomInitPayload } from '../core/types.js';
import { makeEnvelope } from '../comms/protocol.js';
import { handleDomRequest } from '../proxy/dom-proxy.js';
import type { ScriptQueueEntry } from './interceptor.js';

export interface ScriptWorkerHandle {
  postScript(entry: ScriptQueueEntry): void;
  terminate(): void;
}

// Worker source is injected at build time via inline-worker plugin
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import scriptWorkerSource from 'worker:../workers/script-worker.ts';

export function createScriptWorker(): ScriptWorkerHandle {
  const blob = new Blob([scriptWorkerSource], { type: 'text/javascript' });
  const url = URL.createObjectURL(blob);
  const worker = new Worker(url);
  URL.revokeObjectURL(url);

  // Build DOM init snapshot from main thread
  const initPayload: DomInitPayload = {
    userAgent: navigator.userAgent,
    language: navigator.language,
    href: location.href,
    screenWidth: screen.width,
    screenHeight: screen.height,
    devicePixelRatio: window.devicePixelRatio,
    cookie: document.cookie,
  };

  // Wait for WORKER_READY, then send DOM_INIT
  worker.onmessage = (e: MessageEvent) => {
    if (!e.data || e.data.type !== 'WORKER_READY') return;

    worker.postMessage(makeEnvelope('DOM_INIT', initPayload));

    // Re-route subsequent messages to DOM handler
    worker.onmessage = (ev: MessageEvent) => {
      const env = ev.data as Envelope;
      if (!env?.type) return;

      if (env.type === 'DOM_GET' || env.type === 'DOM_SET' || env.type === 'DOM_CALL') {
        handleDomRequest(env, (response) => worker.postMessage(response));
      }
    };
  };

  return {
    postScript(entry: ScriptQueueEntry): void {
      let fnSource: string;

      if (entry.src) {
        // Fetch and forward the script source asynchronously
        fetch(entry.src)
          .then((r) => r.text())
          .then((source) => {
            worker.postMessage(
              makeEnvelope('TASK_RUN', { taskId: 'script', fnSource: source, args: [] }),
            );
          })
          .catch((err) => {
            console.error(`[threadpeace] Failed to fetch script ${entry.src}:`, err);
          });
      } else if (entry.inline) {
        fnSource = entry.inline;
        worker.postMessage(
          makeEnvelope('TASK_RUN', { taskId: 'script', fnSource, args: [] }),
        );
      }
    },

    terminate(): void {
      worker.terminate();
    },
  };
}
