export { init } from './core/config.js';
export { offload } from './task/offload.js';
export { task } from './task/task.js';
export { module } from './task/module.js';
export { report, isWorker } from './workers/worker-api.js';

export { debugBus } from './debug/debug-bus.js';
export { getPoolStats } from './debug/stats.js';
export { mountDebugOverlay } from './debug/overlay.js';
export { attachLogger } from './debug/logger.js';

export type {
  ThreadpeaceConfig,
  TaskHandle,
  TaskEvents,
  OffloadedFn,
  ModuleProxy,
  WorkerError,
} from './core/types.js';
export type { DebugEvent, DebugEventType } from './debug/debug-bus.js';
export type { PoolStats } from './debug/stats.js';
export type { OverlayOptions, OverlayHandle } from './debug/overlay.js';
