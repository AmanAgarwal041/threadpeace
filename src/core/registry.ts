import type { ThreadpeaceConfig } from './types.js';

interface Registry {
  config: Required<ThreadpeaceConfig> | null;
  initialized: boolean;
}

const registry: Registry = {
  config: null,
  initialized: false,
};

export function getRegistry(): Registry {
  return registry;
}

export function setConfig(config: Required<ThreadpeaceConfig>): void {
  registry.config = config;
  registry.initialized = true;
}

export function getConfig(): Required<ThreadpeaceConfig> {
  if (!registry.config) {
    throw new Error('[threadpeace] Not initialized. Call init() before using threadpeace.');
  }
  return registry.config;
}

export function isInitialized(): boolean {
  return registry.initialized;
}
