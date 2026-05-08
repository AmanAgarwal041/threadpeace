export interface PoolConfig {
  min: number;
  max: number;
  idleTimeout: number;
  strategy: 'round-robin' | 'least-busy' | 'lifo';
}

export const DEFAULT_POOL_CONFIG: PoolConfig = {
  min: 1,
  max: typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency ?? 4) : 4,
  idleTimeout: 30_000,
  strategy: 'least-busy',
};
