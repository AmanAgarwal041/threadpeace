export function hasSharedArrayBuffer(): boolean {
  return typeof SharedArrayBuffer !== 'undefined';
}

export function isCrossOriginIsolated(): boolean {
  return typeof crossOriginIsolated !== 'undefined' && crossOriginIsolated;
}

export function hasAtomics(): boolean {
  return typeof Atomics !== 'undefined';
}

export function canUseAtomics(): boolean {
  return hasSharedArrayBuffer() && hasAtomics() && isCrossOriginIsolated();
}

export function hasWorkerSupport(): boolean {
  return typeof Worker !== 'undefined';
}

export function hasModuleWorkerSupport(): boolean {
  if (!hasWorkerSupport()) return false;
  try {
    new Worker('data:,', { type: 'module' });
    return true;
  } catch {
    return false;
  }
}
