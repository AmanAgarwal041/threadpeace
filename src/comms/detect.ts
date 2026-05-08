import { canUseAtomics } from '../utils/feature-detect.js';
import type { ThreadpeaceConfig } from '../core/types.js';

export type CommsStrategy = 'atomics' | 'message-channel';

export function detectCommsStrategy(
  preference: ThreadpeaceConfig['comms'] = 'auto',
): CommsStrategy {
  if (preference === 'atomics') {
    if (!canUseAtomics()) {
      console.warn(
        '[threadpeace] Atomics requested but unavailable. ' +
          'Ensure Cross-Origin-Opener-Policy: same-origin and ' +
          'Cross-Origin-Embedder-Policy: require-corp headers are set. ' +
          'Falling back to message-channel.',
      );
      return 'message-channel';
    }
    return 'atomics';
  }

  if (preference === 'message-channel') return 'message-channel';

  // auto
  return canUseAtomics() ? 'atomics' : 'message-channel';
}
