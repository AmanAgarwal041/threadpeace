import { CommChannel } from './channel.js';
import type { Envelope } from '../core/types.js';
import { isEnvelope } from './protocol.js';

// SharedArrayBuffer layout per worker (indices into Int32Array):
//   [0] lock word: 0=idle, 1=pending answer, 2=ready
//   [1] byte length of response payload
// Payload bytes start at byte offset 8 in the Uint8 view.

const LOCK_IDX = 0;
const LEN_IDX = 1;
const PAYLOAD_BYTE_OFFSET = 8;

const IDLE = 0;
const READY = 2;

export class AtomicsChannel extends CommChannel {
  private i32: Int32Array;
  private u8: Uint8Array;
  private worker: Worker | MessagePort;
  private decoder = new TextDecoder();
  private encoder = new TextEncoder();

  constructor(
    worker: Worker | MessagePort,
    sharedBuffer: SharedArrayBuffer,
  ) {
    super();
    this.worker = worker;
    this.i32 = new Int32Array(sharedBuffer);
    this.u8 = new Uint8Array(sharedBuffer);

    (worker as Worker).addEventListener('message', (e: MessageEvent) => {
      if (isEnvelope(e.data)) this.dispatch(e.data);
    });
  }

  send(envelope: Envelope, transfer: Transferable[] = []): void {
    (this.worker as Worker).postMessage(envelope, transfer);
  }

  /** Called on the main thread to respond to a blocking DOM request from a worker. */
  respondBlocking(responseEnvelope: Envelope): void {
    const bytes = this.encoder.encode(JSON.stringify(responseEnvelope));
    this.u8.set(bytes, PAYLOAD_BYTE_OFFSET);
    Atomics.store(this.i32, LEN_IDX, bytes.byteLength);
    Atomics.store(this.i32, LOCK_IDX, READY);
    Atomics.notify(this.i32, LOCK_IDX, 1);
  }

  /**
   * Called on the WORKER side to send a request and block until the main thread responds.
   * Returns the deserialized response envelope.
   */
  sendBlocking<T = unknown>(envelope: Envelope): T {
    // Reset lock before sending
    Atomics.store(this.i32, LOCK_IDX, IDLE);
    (self as unknown as Worker).postMessage(envelope);

    // Block until READY
    Atomics.wait(this.i32, LOCK_IDX, IDLE);

    const len = Atomics.load(this.i32, LEN_IDX);
    const bytes = this.u8.slice(PAYLOAD_BYTE_OFFSET, PAYLOAD_BYTE_OFFSET + len);
    const responseEnv = JSON.parse(this.decoder.decode(bytes)) as Envelope<T>;

    // Reset for next call
    Atomics.store(this.i32, LOCK_IDX, IDLE);

    return responseEnv.payload;
  }

  close(): void {
    if ('terminate' in this.worker) this.worker.terminate();
  }
}

/** Create a SharedArrayBuffer sized for the atomics channel. */
export function createSharedBuffer(size: number): SharedArrayBuffer {
  return new SharedArrayBuffer(size);
}
