import type { Envelope } from '../core/types.js';

export type EnvelopeHandler = (env: Envelope) => void;

export abstract class CommChannel {
  protected handlers: EnvelopeHandler[] = [];

  abstract send(envelope: Envelope, transfer?: Transferable[]): void;
  abstract close(): void;

  receive(handler: EnvelopeHandler): void {
    this.handlers.push(handler);
  }

  removeHandler(handler: EnvelopeHandler): void {
    this.handlers = this.handlers.filter((h) => h !== handler);
  }

  protected dispatch(env: Envelope): void {
    for (const h of this.handlers) h(env);
  }
}
