import { afterEach, describe, expect, it } from 'vitest';
import {
  getPoolStats,
  resetScriptStats,
  trackScriptTaskComplete,
  trackScriptTaskQueued,
  trackScriptTaskRun,
  trackScriptWorkerSpawn,
  trackScriptWorkerTerminate,
} from '../../src/debug/stats.js';
import { resetTaskPool } from '../../src/task/pool-singleton.js';

afterEach(() => {
  resetScriptStats();
  resetTaskPool();
});

describe('script worker stats', () => {
  it('includes script workers in pool stats', () => {
    trackScriptWorkerSpawn('script_1');

    expect(getPoolStats()).toMatchObject({
      total: 1,
      idle: 1,
      busy: 0,
      queued: 0,
    });
  });

  it('tracks queued and busy script tasks', () => {
    trackScriptWorkerSpawn('script_1');
    trackScriptTaskQueued();
    expect(getPoolStats().queued).toBe(1);

    trackScriptTaskRun('script_1');
    expect(getPoolStats()).toMatchObject({
      total: 1,
      idle: 0,
      busy: 1,
      queued: 0,
    });

    trackScriptTaskComplete('script_1');
    expect(getPoolStats()).toMatchObject({
      total: 1,
      idle: 1,
      busy: 0,
      queued: 0,
    });
  });

  it('removes terminated script workers', () => {
    trackScriptWorkerSpawn('script_1');
    trackScriptWorkerTerminate('script_1');

    expect(getPoolStats()).toMatchObject({
      total: 0,
      idle: 0,
      busy: 0,
    });
  });
});
