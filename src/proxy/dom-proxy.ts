import type { Envelope, DomInitPayload } from '../core/types.js';
import { ProxyValueCache, STATIC_KEYS } from './cache.js';
import { createProxyHandler } from './proxy-handlers.js';
import { deferred } from '../utils/deferred.js';
import { makeEnvelope } from '../comms/protocol.js';

type SendFn = (env: Envelope) => void;

export interface WorkerGlobalContext {
  window: object;
  document: object;
  navigator: object;
  location: object;
  console: object;
  [key: string]: unknown;
}

export interface WorkerGlobal {
  context: WorkerGlobalContext;
  resolveResponse: (env: Envelope) => void;
}

/**
 * Creates a synthetic global object for use inside script-worker.ts.
 * All DOM access is proxied back to the main thread.
 */
export function createWorkerGlobal(init: DomInitPayload, send: SendFn): WorkerGlobal {
  const cache = new ProxyValueCache();
  const pending = new Map<string, ReturnType<typeof deferred>>();
  const cookieStore = { value: init.cookie ?? '' };

  // Pre-populate static cache from init snapshot
  cache.set('navigator.userAgent', init.userAgent);
  cache.set('navigator.language', init.language);
  cache.set('location.href', init.href);
  cache.set('screen.width', init.screenWidth);
  cache.set('screen.height', init.screenHeight);
  cache.set('devicePixelRatio', init.devicePixelRatio);

  // Blocking send: post a DOM_GET/CALL and wait synchronously (Atomics) or
  // asynchronously (MessageChannel). For worker context we use synchronous waiting
  // via Atomics.wait if available, else we post and suspend (scripts that use sync
  // DOM reads without Atomics will receive cached/undefined values with a warning).
  const sendBlocking = (env: Envelope): unknown => {
    const def = deferred<unknown>();
    pending.set(env.id, def);
    send(env);

    // If Atomics is available, the worker thread is actually blocked by the
    // AtomicsChannel.sendBlocking() call in script-worker.ts.
    // Here we just record the pending entry; resolveResponse() fulfills it.
    // For the sync-XHR fallback this returns undefined with a warning.
    if (typeof Atomics === 'undefined') {
      console.warn(
        `[threadpeace] Synchronous DOM read for "${env.payload}" ` +
          'requires Atomics. Add COOP/COEP headers or use async-compatible scripts.',
      );
      return undefined;
    }

    // Resolved synchronously by AtomicsChannel before this returns
    return undefined;
  };

  const handlerOpts = {
    cache,
    send,
    sendBlocking,
    pending,
    cookieStore,
    path: [],
  };

  const windowProxy = new Proxy({} as object, createProxyHandler({ ...handlerOpts, path: ['window'] }));
  const documentProxy = new Proxy({} as object, createProxyHandler({ ...handlerOpts, path: ['document'] }));
  const navigatorProxy = new Proxy({} as object, createProxyHandler({ ...handlerOpts, path: ['navigator'] }));
  const locationProxy = new Proxy({} as object, createProxyHandler({ ...handlerOpts, path: ['location'] }));

  const consoleProxy: Console = {
    log: (...args) => send(makeEnvelope('DOM_CALL', { path: ['console', 'log'], args })),
    warn: (...args) => send(makeEnvelope('DOM_CALL', { path: ['console', 'warn'], args })),
    error: (...args) => send(makeEnvelope('DOM_CALL', { path: ['console', 'error'], args })),
    info: (...args) => send(makeEnvelope('DOM_CALL', { path: ['console', 'info'], args })),
    debug: (...args) => send(makeEnvelope('DOM_CALL', { path: ['console', 'debug'], args })),
  } as Console;

  const context: WorkerGlobalContext = {
    window: windowProxy,
    document: documentProxy,
    navigator: navigatorProxy,
    location: locationProxy,
    console: consoleProxy,
    // Forward common globals
    fetch: self.fetch?.bind(self),
    setTimeout: self.setTimeout?.bind(self),
    clearTimeout: self.clearTimeout?.bind(self),
    setInterval: self.setInterval?.bind(self),
    clearInterval: self.clearInterval?.bind(self),
    Promise,
    JSON,
    Math,
    Date,
    Array,
    Object,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    Map,
    Set,
    WeakMap,
    WeakSet,
    Symbol,
    Proxy,
    Reflect,
  };

  // Make window self-referential
  (context as Record<string, unknown>).window = context;

  function resolveResponse(env: Envelope): void {
    const def = pending.get(env.id);
    if (def) {
      pending.delete(env.id);
      def.resolve(env.payload);
    }
  }

  return { context, resolveResponse };
}

/**
 * Main-thread handler for DOM_GET / DOM_SET / DOM_CALL messages from script-worker.
 * Executes the operation on the real DOM and posts back DOM_RESULT.
 */
export function handleDomRequest(env: Envelope, replyFn: SendFn): void {
  const { path, args, value } = env.payload as import('../core/types.js').DomAccessPayload;

  try {
    let result: unknown;

    if (env.type === 'DOM_SET') {
      // Navigate to parent and set property
      let obj: Record<string, unknown> = window as unknown as Record<string, unknown>;
      for (let i = 0; i < path.length - 1; i++) obj = obj[path[i]] as Record<string, unknown>;
      obj[path[path.length - 1]] = value;
    } else {
      // DOM_GET or DOM_CALL — navigate path
      let obj: unknown = window;
      for (let i = 0; i < path.length - 1; i++) {
        obj = (obj as Record<string, unknown>)[path[i]];
      }
      const prop = path[path.length - 1];
      const target = (obj as Record<string, unknown>)[prop];

      if (env.type === 'DOM_CALL' && typeof target === 'function') {
        result = (target as (...a: unknown[]) => unknown).apply(obj, args ?? []);
      } else {
        result = target;
      }
    }

    const response = makeEnvelope(
      'DOM_RESULT',
      { value: result } satisfies import('../core/types.js').DomResultPayload,
      { taskId: env.taskId },
    );
    // Match correlation id so the worker's pending map can resolve it
    response.id = env.id;
    replyFn(response);
  } catch (err: unknown) {
    const error = err instanceof Error ? err : new Error(String(err));
    const response = makeEnvelope(
      'DOM_RESULT',
      { value: undefined, error: error.message } satisfies import('../core/types.js').DomResultPayload,
    );
    response.id = env.id;
    replyFn(response);
  }
}
