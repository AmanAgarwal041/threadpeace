import type { Envelope, DomAccessPayload, DomResultPayload } from '../core/types.js';
import { makeEnvelope } from '../comms/protocol.js';
import { ProxyValueCache, STATIC_KEYS, NON_BLOCKING_METHODS } from './cache.js';
import { deferred } from '../utils/deferred.js';

type SendFn = (env: Envelope) => void;
type SendBlockingFn = (env: Envelope) => unknown;

export interface ProxyHandlerOptions {
  path: string[];
  cache: ProxyValueCache;
  send: SendFn;
  sendBlocking: SendBlockingFn;
  pending: Map<string, ReturnType<typeof deferred>>;
  cookieStore: { value: string };
}

export function createProxyHandler(opts: ProxyHandlerOptions): ProxyHandler<object> {
  const { path, cache, send, sendBlocking, pending, cookieStore } = opts;
  const fullPath = path.join('.');

  return {
    get(_target, prop: string | symbol): unknown {
      // Allow implicit type coercion — prevents "Cannot convert object to primitive value"
      if (prop === Symbol.toPrimitive) return () => undefined;
      if (prop === Symbol.toStringTag)  return 'Object';
      if (prop === Symbol.iterator)     return undefined;
      if (prop === Symbol.hasInstance)  return undefined;
      if (typeof prop === 'symbol')     return undefined;

      const childPath = [...path, prop];
      const childKey = childPath.join('.');

      // Special: document.cookie — return cached value
      if (childKey === 'document.cookie') {
        return cookieStore.value;
      }

      // Static cache hit
      if (STATIC_KEYS.has(childKey) && cache.has(childKey)) {
        return cache.get(childKey).value;
      }

      // Non-blocking methods return a function that fire-and-forgets
      if (NON_BLOCKING_METHODS.has(prop)) {
        return (...args: unknown[]) => {
          const payload: DomAccessPayload = { path: childPath, args };
          send(makeEnvelope('DOM_CALL', payload));
        };
      }

      // Return a child proxy for chained access (e.g., document.body.classList).
      // Target must be a function so the proxy is callable (apply trap works).
      return new Proxy(
        function () {} as object,
        createProxyHandler({ ...opts, path: childPath }),
      );
    },

    set(_target, prop: string | symbol, value: unknown): boolean {
      if (typeof prop === 'symbol') return true;
      const childPath = [...path, prop as string];

      // Special: document.cookie write — sync to main thread + update local cache
      if (childPath.join('.') === 'document.cookie') {
        cookieStore.value = value as string;
        const payload: DomAccessPayload = { path: childPath, value };
        send(makeEnvelope('DOM_SET', payload));
        return true;
      }

      const payload: DomAccessPayload = { path: childPath, value };
      send(makeEnvelope('DOM_SET', payload));
      return true;
    },

    // "prop" in proxy — needed for `"sendBeacon" in navigator` style checks.
    // Our proxy handles any string property access, so always return true for strings.
    has(_target, prop: string | symbol): boolean {
      if (typeof prop === 'symbol') return false;
      return true;
    },

    apply(_target, _thisArg, args: unknown[]): unknown {
      // The proxy itself is being called as a function (e.g., document.querySelector('.x'))
      const payload: DomAccessPayload = { path, args };
      const env = makeEnvelope('DOM_CALL', payload);

      // Check if this is a non-blocking call
      const methodName = path[path.length - 1];
      if (NON_BLOCKING_METHODS.has(methodName)) {
        send(env);
        return undefined;
      }

      // Blocking call — use sendBlocking
      const result = sendBlocking(env) as DomResultPayload;
      if (result?.error) throw new Error(result.error);
      return result?.value;
    },
  };
}
