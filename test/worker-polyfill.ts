// Installs a worker_threads-based replacement for the Web Worker API in tests.
// Called once in test/setup.ts.

import { Worker as NodeWorker } from 'node:worker_threads';
import { setWorkerFactory } from '../src/pool/pool-worker.js';

type WorkerLike = {
  postMessage(data: unknown, transfer?: unknown): void;
  terminate(): void;
  onmessage: ((e: { data: unknown }) => void) | null;
  onerror: ((e: { message: string }) => void) | null;
  addEventListener(type: string, fn: (e: unknown) => void): void;
  removeEventListener(type: string, fn: (e: unknown) => void): void;
};

function createNodeWorker(source: string): WorkerLike {
  // Wrap the IIFE worker source in a worker_threads shim that provides
  // the Web Worker `self` / `postMessage` / `onmessage` API.
  const wrapped = `
const { parentPort } = require('worker_threads');
const _handlers = [];
const self = {
  __threadpeace__: undefined,
  postMessage(data) { parentPort.postMessage(data); },
  get onmessage() { return this._onmessage || null; },
  set onmessage(fn) { this._onmessage = fn; },
  addEventListener(type, fn) {
    if (type === 'message') _handlers.push(fn);
  },
  removeEventListener(type, fn) {},
  fetch: (...a) => globalThis.fetch?.(...a),
  setTimeout, clearTimeout, setInterval, clearInterval,
  Promise, JSON, Math, Date, Array, Object, String, Number, Boolean,
  RegExp, Error, Map, Set, WeakMap, WeakSet, Symbol,
};
global.self = self;

parentPort.on('message', (data) => {
  const ev = { data };
  if (self._onmessage) self._onmessage(ev);
  for (const h of _handlers) h(ev);
});

(function(){ ${source} })();

// After the IIFE runs, task-worker.ts will have assigned self.report and
// self.isWorker. Mirror them onto global so user functions can call report()
// without an explicit reference.
if (typeof self.report === 'function') global.report = self.report.bind(self);
if (typeof self.isWorker === 'function') global.isWorker = self.isWorker.bind(self);
if (typeof self.__threadpeace__ !== 'undefined') global.__threadpeace__ = self.__threadpeace__;
`;

  const nw = new NodeWorker(wrapped, { eval: true });
  const msgListeners: Array<(e: { data: unknown }) => void> = [];

  const workerLike: WorkerLike = {
    onmessage: null,
    onerror: null,

    postMessage(data: unknown) {
      nw.postMessage(data);
    },

    terminate() {
      nw.terminate();
    },

    addEventListener(type: string, fn: (e: unknown) => void) {
      if (type === 'message') msgListeners.push(fn as (e: { data: unknown }) => void);
    },

    removeEventListener(type: string, fn: (e: unknown) => void) {
      if (type === 'message') {
        const idx = msgListeners.indexOf(fn as (e: { data: unknown }) => void);
        if (idx !== -1) msgListeners.splice(idx, 1);
      }
    },
  };

  nw.on('message', (data) => {
    const ev = { data } as MessageEvent;
    workerLike.onmessage?.(ev);
    for (const fn of msgListeners) fn(ev);
  });

  nw.on('error', (err) => {
    console.error('[TestWorker]', err);
    workerLike.onerror?.({ message: err.message });
  });

  return workerLike;
}

export function installWorkerPolyfill(): void {
  setWorkerFactory(createNodeWorker);
}
