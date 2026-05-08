import { beforeEach } from 'vitest';
import { installWorkerPolyfill } from './worker-polyfill.js';
import { resetTaskPool } from '../src/task/pool-singleton.js';

// Install worker_threads-based Worker polyfill for all tests
installWorkerPolyfill();

// Reset the task pool singleton between tests so each test gets a fresh pool
beforeEach(() => {
  resetTaskPool();
});
