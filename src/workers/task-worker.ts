// This file is compiled as a self-contained IIFE worker bundle.
// It receives TASK_RUN messages, executes the function, and posts results back.

import type { Envelope, TaskRunPayload, TaskResultPayload, TaskErrorPayload, TaskProgressPayload } from '../core/types.js';
import { isEnvelope } from '../comms/protocol.js';
import { uid } from '../utils/uid.js';

// Mark this as a threadpeace worker context
(self as unknown as Record<string, unknown>).__threadpeace__ = true;

let currentTaskId: string | null = null;

// Inject report() into global scope so offloaded functions can call it without importing
(self as unknown as Record<string, unknown>).report = function (pct: number, payload?: unknown) {
  if (!currentTaskId) return;
  const env: Envelope<TaskProgressPayload> = {
    type: 'TASK_PROGRESS',
    id: uid(),
    taskId: currentTaskId,
    payload: { taskId: currentTaskId, pct, payload },
  };
  self.postMessage(env);
};

(self as unknown as Record<string, unknown>).isWorker = () => true;

self.onmessage = async (e: MessageEvent) => {
  if (!isEnvelope(e.data)) return;
  const env = e.data as Envelope;

  if (env.type === 'TASK_RUN') {
    const { taskId, fnSource, args } = env.payload as TaskRunPayload;
    currentTaskId = taskId;

    try {
      // Reconstruct the function from its source string and invoke it
      // eslint-disable-next-line no-new-func
      const fn = new Function(`return (${fnSource})`)() as (...a: unknown[]) => unknown;
      const result = await fn(...args);

      const resultEnv: Envelope<TaskResultPayload> = {
        type: 'TASK_RESULT',
        id: uid(),
        taskId,
        payload: { taskId, result },
      };
      self.postMessage(resultEnv);
    } catch (err: unknown) {
      const error = err instanceof Error ? err : new Error(String(err));
      const errEnv: Envelope<TaskErrorPayload> = {
        type: 'TASK_ERROR',
        id: uid(),
        taskId,
        payload: { taskId, message: error.message, stack: error.stack },
      };
      self.postMessage(errEnv);
    } finally {
      currentTaskId = null;
    }
  }

  if (env.type === 'TASK_CANCEL') {
    // Best-effort: mark cancelled so in-flight work knows to stop
    currentTaskId = null;
  }
};
