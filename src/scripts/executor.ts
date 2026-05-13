import type { Envelope, DomInitPayload, ThreadpeaceConfig } from '../core/types.js';
import { makeEnvelope } from '../comms/protocol.js';
import { handleDomRequest } from '../proxy/dom-proxy.js';
import type { ScriptQueueEntry } from './interceptor.js';
import { debugBus } from '../debug/debug-bus.js';
import {
  trackScriptTaskComplete,
  trackScriptTaskDequeued,
  trackScriptTaskQueued,
  trackScriptTaskRun,
  trackScriptWorkerSpawn,
  trackScriptWorkerTerminate,
} from '../debug/stats.js';
import { uid } from '../utils/uid.js';

export interface ScriptWorkerHandle {
  postScript(entry: ScriptQueueEntry): void;
  terminate(): void;
}

// Worker source is injected at build time via inline-worker plugin
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore
import scriptWorkerSource from 'worker:../workers/script-worker.ts';

export function createScriptWorker(config: ThreadpeaceConfig = {}): ScriptWorkerHandle {
  const workerId = `script_${uid()}`;
  let taskCounter = 0;
  const startedAt = new Map<string, number>();

  const blob = new Blob([scriptWorkerSource], { type: 'text/javascript' });
  const url = URL.createObjectURL(blob);
  const worker = new Worker(url);
  URL.revokeObjectURL(url);
  trackScriptWorkerSpawn(workerId);
  debugBus.emit({ type: 'worker:spawn', workerId });

  // Build DOM init snapshot from main thread
  const initPayload: DomInitPayload = {
    userAgent: navigator.userAgent,
    language: navigator.language,
    languages: navigator.languages,
    platform: navigator.platform,
    href: location.href,
    referrer: document.referrer,
    title: document.title,
    screenWidth: screen.width,
    screenHeight: screen.height,
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight,
    devicePixelRatio: window.devicePixelRatio,
    cookie: document.cookie,
    forward: config.forward,
  };

  // TASK_RUN messages must not be sent before DOM_INIT — the worker drops them if
  // workerGlobal isn't set yet. Buffer them until the handshake completes.
  let domInitDone = false;
  const pending: Envelope[] = [];

  const postToWorker = (env: Envelope) => {
    if (env.type === 'TASK_RUN') {
      const taskId = (env.payload as { taskId?: string }).taskId ?? env.taskId ?? env.id;
      startedAt.set(taskId, performance.now());
      trackScriptTaskRun(workerId);
      debugBus.emit({ type: 'task:run', taskId, workerId });
    }
    worker.postMessage(env);
  };

  const send = (env: Envelope) => {
    if (domInitDone) {
      postToWorker(env);
    } else {
      pending.push(env);
    }
  };

  // Wait for WORKER_READY, then send DOM_INIT, then flush buffered scripts
  worker.onmessage = (e: MessageEvent) => {
    if (!e.data || e.data.type !== 'WORKER_READY') return;

    worker.postMessage(makeEnvelope('DOM_INIT', initPayload));
    domInitDone = true;
    for (const msg of pending) postToWorker(msg);
    pending.length = 0;

    // Re-route subsequent messages to DOM handler
    worker.onmessage = (ev: MessageEvent) => {
      const env = ev.data as Envelope;
      if (!env?.type) return;

      if (env.type === 'DOM_GET' || env.type === 'DOM_SET' || env.type === 'DOM_CALL') {
        handleDomRequest(env, (response) => worker.postMessage(response));
      } else if (env.type === 'TASK_RESULT') {
        const taskId = (env.payload as { taskId?: string }).taskId ?? env.taskId ?? env.id;
        const started = startedAt.get(taskId) ?? performance.now();
        startedAt.delete(taskId);
        trackScriptTaskComplete(workerId);
        debugBus.emit({
          type: 'task:complete',
          taskId,
          workerId,
          durationMs: Math.max(0, Math.round(performance.now() - started)),
        });
      } else if (env.type === 'TASK_ERROR') {
        const payload = env.payload as { taskId?: string; message?: string };
        const taskId = payload.taskId ?? env.taskId ?? env.id;
        startedAt.delete(taskId);
        trackScriptTaskComplete(workerId);
        debugBus.emit({
          type: 'task:error',
          taskId,
          workerId,
          message: payload.message ?? 'Script worker error',
        });
      }
    };
  };

  worker.onerror = (event) => {
    console.error('[threadpeace] Script worker error:', event.message, event.filename, event.lineno, event.colno);
  };

  worker.onmessageerror = (event) => {
    console.error('[threadpeace] Script worker message error:', event.data);
  };

  return {
    postScript(entry: ScriptQueueEntry): void {
      const label = entry.src ?? 'inline';
      const taskId = `script:${++taskCounter}:${label}`;
      trackScriptTaskQueued();
      debugBus.emit({ type: 'task:queue', taskId });

      if (entry.src) {
        fetch(entry.src)
          .then((r) => r.text())
          .then((source) => {
            send(makeEnvelope('TASK_RUN', { taskId, fnSource: source, args: [] }, { taskId }));
          })
          .catch((err) => {
            trackScriptTaskDequeued();
            debugBus.emit({
              type: 'task:error',
              taskId,
              workerId,
              message: err instanceof Error ? err.message : String(err),
            });
            console.error(`[threadpeace] Failed to fetch script ${entry.src}:`, err);
          });
      } else if (entry.inline) {
        send(makeEnvelope('TASK_RUN', { taskId, fnSource: entry.inline, args: [] }, { taskId }));
      }
    },

    terminate(): void {
      worker.terminate();
      trackScriptWorkerTerminate(workerId);
      debugBus.emit({ type: 'worker:terminate', workerId });
    },
  };
}
