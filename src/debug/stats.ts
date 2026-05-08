import { getExistingTaskPool } from '../task/pool-singleton.js';

export interface PoolStats {
  /** Total workers currently alive in the pool */
  total: number;
  /** Workers with no in-flight tasks */
  idle: number;
  /** Workers with at least one in-flight task */
  busy: number;
  /** Tasks waiting for a free worker */
  queued: number;
}

const ZERO: PoolStats = { total: 0, idle: 0, busy: 0, queued: 0 };

export function getPoolStats(): PoolStats {
  return getExistingTaskPool()?.stats() ?? ZERO;
}
