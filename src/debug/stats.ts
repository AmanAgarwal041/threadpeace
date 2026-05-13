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

interface ScriptStatsState {
  workers: Map<string, number>;
  queued: number;
}

const globalScope = globalThis as unknown as {
  __threadpeaceScriptStats?: ScriptStatsState;
};

const scriptStats = globalScope.__threadpeaceScriptStats ??= {
  workers: new Map<string, number>(),
  queued: 0,
};

export function trackScriptWorkerSpawn(workerId: string): void {
  scriptStats.workers.set(workerId, scriptStats.workers.get(workerId) ?? 0);
}

export function trackScriptWorkerTerminate(workerId: string): void {
  scriptStats.workers.delete(workerId);
}

export function trackScriptTaskQueued(): void {
  scriptStats.queued += 1;
}

export function trackScriptTaskRun(workerId: string): void {
  scriptStats.queued = Math.max(0, scriptStats.queued - 1);
  scriptStats.workers.set(workerId, (scriptStats.workers.get(workerId) ?? 0) + 1);
}

export function trackScriptTaskDequeued(): void {
  scriptStats.queued = Math.max(0, scriptStats.queued - 1);
}

export function trackScriptTaskComplete(workerId: string): void {
  scriptStats.workers.set(workerId, Math.max(0, (scriptStats.workers.get(workerId) ?? 0) - 1));
}

export function resetScriptStats(): void {
  scriptStats.workers.clear();
  scriptStats.queued = 0;
}

function getScriptStats(): PoolStats {
  let busy = 0;
  for (const count of scriptStats.workers.values()) {
    if (count > 0) busy += 1;
  }

  const total = scriptStats.workers.size;
  return {
    total,
    busy,
    idle: Math.max(0, total - busy),
    queued: scriptStats.queued,
  };
}

export function getPoolStats(): PoolStats {
  const taskStats = getExistingTaskPool()?.stats() ?? ZERO;
  const scripts = getScriptStats();

  return {
    total: taskStats.total + scripts.total,
    idle: taskStats.idle + scripts.idle,
    busy: taskStats.busy + scripts.busy,
    queued: taskStats.queued + scripts.queued,
  };
}
