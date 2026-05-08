import type { ThreadpeaceConfig } from './types.js';
import { setConfig } from './registry.js';
import { attachLogger } from '../debug/logger.js';

const DEFAULTS: Required<ThreadpeaceConfig> = {
  pool: {
    min: 1,
    max: typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency ?? 4) : 4,
    idleTimeout: 30_000,
    strategy: 'least-busy',
  },
  comms: 'auto',
  sharedBufferSize: 65_536,
  workerDir: '/~threadpeace/',
  resolveUrl: (url) => url,
  onWorkerError: () => {},
  forward: [],
  loadOnMainThread: [],
  debug: false,
};

export function init(config: ThreadpeaceConfig = {}): void {
  const merged: Required<ThreadpeaceConfig> = {
    ...DEFAULTS,
    ...config,
    pool: { ...DEFAULTS.pool, ...config.pool },
  };
  setConfig(merged);
  if (merged.debug) attachLogger();
}

export type { ThreadpeaceConfig };
