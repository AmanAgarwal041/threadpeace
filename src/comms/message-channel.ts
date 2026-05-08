import { CommChannel } from './channel.js';
import type { Envelope } from '../core/types.js';
import { deferred, type Deferred } from '../utils/deferred.js';
import { isEnvelope } from './protocol.js';

export class MessageChannelComm extends CommChannel {
  private port: MessagePort;
  private pending = new Map<string, Deferred<unknown>>();

  constructor(port: MessagePort) {
    super();
    this.port = port;
    port.onmessage = (e: MessageEvent) => {
      if (!isEnvelope(e.data)) return;
      const env = e.data as Envelope;

      // Resolve a pending blocking-style call by correlation id
      const pending = this.pending.get(env.id);
      if (pending) {
        this.pending.delete(env.id);
        if (env.type === 'DOM_RESULT' && (env.payload as { error?: string }).error) {
          pending.reject(new Error((env.payload as { error: string }).error));
        } else {
          pending.resolve(env.payload);
        }
        return;
      }

      this.dispatch(env);
    };
    port.start();
  }

  send(envelope: Envelope, transfer: Transferable[] = []): void {
    this.port.postMessage(envelope, transfer);
  }

  /**
   * Async-style "blocking" call: send envelope and await response matched by id.
   * Unlike AtomicsChannel this does NOT block the thread — it returns a Promise.
   */
  async sendAsync<T = unknown>(envelope: Envelope): Promise<T> {
    const def = deferred<T>();
    this.pending.set(envelope.id, def as Deferred<unknown>);
    this.port.postMessage(envelope);
    return def.promise;
  }

  close(): void {
    this.port.close();
  }
}

/** Create a paired MessageChannel and return both ports. */
export function createMessageChannelPair(): [MessagePort, MessagePort] {
  const { port1, port2 } = new MessageChannel();
  return [port1, port2];
}
