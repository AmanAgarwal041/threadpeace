// APIs injected into the worker global scope at task-worker startup.
// These are available inside any function passed to offload() or task()
// without requiring an explicit import.

declare const __threadpeace_taskId__: string;

/** Report progress from within an offloaded function (0.0 → 1.0). */
export function report(pct: number, payload?: unknown): void {
  // In a real worker environment this function is replaced at runtime by
  // task-worker.ts with a postMessage-based implementation.
  // This export exists only for TypeScript typing purposes.
  if (typeof self !== 'undefined' && typeof __threadpeace_taskId__ !== 'undefined') {
    self.postMessage({
      type: 'TASK_PROGRESS',
      id: `prog_${Date.now()}`,
      taskId: __threadpeace_taskId__,
      payload: { taskId: __threadpeace_taskId__, pct, payload },
    });
  }
}

/** Returns true when running inside a threadpeace worker. */
export function isWorker(): boolean {
  return (
    typeof self !== 'undefined' &&
    typeof (self as unknown as { __threadpeace__: unknown }).__threadpeace__ !== 'undefined'
  );
}
