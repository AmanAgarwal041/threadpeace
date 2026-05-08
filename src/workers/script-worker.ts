// Worker that executes third-party scripts (type="threadpeace").
// It receives a DOM_INIT snapshot, sets up the proxy global, then
// executes scripts in a with(workerGlobal){...} context.

import type { Envelope, DomInitPayload, DomAccessPayload, DomResultPayload } from '../core/types.js';
import { isEnvelope } from '../comms/protocol.js';
import { uid } from '../utils/uid.js';
import { createWorkerGlobal } from '../proxy/dom-proxy.js';

(self as unknown as Record<string, unknown>).__threadpeace__ = true;

let workerGlobal: ReturnType<typeof createWorkerGlobal> | null = null;

self.onmessage = async (e: MessageEvent) => {
  if (!isEnvelope(e.data)) return;
  const env = e.data as Envelope;

  if (env.type === 'DOM_INIT') {
    const init = env.payload as DomInitPayload;
    workerGlobal = createWorkerGlobal(init, (req: Envelope) => {
      self.postMessage(req);
    });
    return;
  }

  if (env.type === 'DOM_RESULT') {
    // Forward response to the proxy waiting for it
    workerGlobal?.resolveResponse(env);
    return;
  }

  if (env.type === 'TASK_RUN') {
    // Run an inline or remote script
    const { fnSource } = env.payload as { taskId: string; fnSource: string; args: unknown[] };
    if (!workerGlobal) return;

    try {
      // Wrap script in with(workerGlobal) so bare window/document resolve to proxy
      // eslint-disable-next-line no-new-func
      const wrapped = new Function('__global__', `with(__global__) { ${fnSource} }`);
      await wrapped(workerGlobal.context);
    } catch (err: unknown) {
      console.error('[threadpeace:script-worker]', err);
    }
    return;
  }

  if (env.type === 'WORKER_ACK') {
    const ready: Envelope = { type: 'WORKER_READY', id: uid(), payload: null };
    self.postMessage(ready);
  }
};

// Handshake
const ack: Envelope = { type: 'WORKER_READY', id: uid(), payload: null };
self.postMessage(ack);
