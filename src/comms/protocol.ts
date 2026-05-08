import type { Envelope, MessageType } from '../core/types.js';
import { uid } from '../utils/uid.js';

export function makeEnvelope<T>(
  type: MessageType,
  payload: T,
  extras: Partial<Omit<Envelope<T>, 'type' | 'payload' | 'id'>> = {},
): Envelope<T> {
  return { type, id: uid(), payload, ...extras };
}

export function isEnvelope(v: unknown): v is Envelope {
  return (
    typeof v === 'object' &&
    v !== null &&
    'type' in v &&
    'id' in v &&
    'payload' in v
  );
}
