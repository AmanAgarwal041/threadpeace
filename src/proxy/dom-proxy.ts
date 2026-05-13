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
  cache.set('navigator.languages', init.languages ?? [init.language]);
  cache.set('navigator.platform', init.platform ?? '');
  cache.set('navigator.cookieEnabled', true);
  cache.set('screen.width', init.screenWidth);
  cache.set('screen.height', init.screenHeight);
  cache.set('devicePixelRatio', init.devicePixelRatio);

  // Parse href to fill all location.* fields (avoids proxy returning non-string)
  try {
    const u = new URL(init.href);
    cache.set('location.href',     u.href);
    cache.set('location.origin',   u.origin);
    cache.set('location.protocol', u.protocol);
    cache.set('location.hostname', u.hostname);
    cache.set('location.pathname', u.pathname);
    cache.set('location.search',   u.search);
    cache.set('location.hash',     u.hash);
    cache.set('document.domain',   u.hostname);
  } catch {
    cache.set('location.href',     init.href);
    cache.set('location.origin',   '');
    cache.set('location.protocol', 'https:');
    cache.set('location.hostname', '');
    cache.set('location.pathname', '/');
    cache.set('location.search',   '');
    cache.set('location.hash',     '');
    cache.set('document.domain',   '');
  }

  // Document defaults
  cache.set('document.characterSet', 'UTF-8');
  cache.set('document.charset',      'UTF-8');
  cache.set('document.referrer',     init.referrer ?? '');
  cache.set('document.title',        init.title ?? '');

  // Viewport dimensions
  cache.set('window.innerWidth',  init.innerWidth  ?? init.screenWidth);
  cache.set('window.innerHeight', init.innerHeight ?? init.screenHeight);
  cache.set('window.outerWidth',  init.screenWidth);
  cache.set('window.outerHeight', init.screenHeight);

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

  // Forward reference — set after context is created so sub-script stubs can eval
  // scripts in the same worker context (e.g., gtag.js calls createElement('script')+appendChild)
  let runScript: ((source: string) => void) | null = null;

  function createElementStub(tag: string): Record<string, unknown> {
    const stored: Record<string, unknown> = {};

    // Anchor elements are used as URL parsers (e.g. GTM: createElement('a'), set href, read pathname)
    if (tag.toLowerCase() === 'a') {
      const parsed = { href: '', protocol: 'https:', hostname: '', pathname: '/', search: '', hash: '', host: '', port: '', origin: '' };
      const anchor: Record<string, unknown> = {
        tagName: 'A', nodeType: 1, parentNode: null,
        get href()     { return parsed.href; },
        set href(v: unknown) {
          try {
            const u = new URL(v as string);
            parsed.href = u.href; parsed.protocol = u.protocol; parsed.hostname = u.hostname;
            parsed.pathname = u.pathname; parsed.search = u.search; parsed.hash = u.hash;
            parsed.host = u.host; parsed.port = u.port; parsed.origin = u.origin;
          } catch {
            parsed.href = String(v); parsed.pathname = '/'; parsed.protocol = 'https:';
            parsed.hostname = ''; parsed.search = ''; parsed.hash = '';
            parsed.host = ''; parsed.port = ''; parsed.origin = '';
          }
        },
        get protocol() { return parsed.protocol; },
        get hostname() { return parsed.hostname; },
        get pathname() { return parsed.pathname; },
        get search()   { return parsed.search; },
        get hash()     { return parsed.hash; },
        get host()     { return parsed.host; },
        get port()     { return parsed.port; },
        get origin()   { return parsed.origin; },
        getAttribute:    (k: string) => stored[k] ?? null,
        setAttribute:    (k: string, v: unknown) => { stored[k] = v; },
        removeAttribute: (k: string) => { delete stored[k]; },
        addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => true,
        appendChild: (c: unknown) => c, insertBefore: (c: unknown) => c, remove: () => {},
        toString() { return parsed.href; },
      };
      return anchor;
    }

    const el: Record<string, unknown> = {
      tagName:    tag.toUpperCase(),
      nodeType:   1,
      parentNode: null,
      async:      false,
      defer:      false,
      type:       '',
      id:         '',
      className:  '',
      innerHTML:  '',
      style:      {},
      dataset:    {},
      classList:  { add: () => {}, remove: () => {}, contains: () => false, toggle: () => {} },
      getAttribute:    (k: string) => stored[k] ?? null,
      setAttribute:    (k: string, v: unknown) => { stored[k] = v; (el as Record<string, unknown>)[k] = v; },
      removeAttribute: (k: string) => { delete stored[k]; delete (el as Record<string, unknown>)[k]; },
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => true,
      appendChild:  (child: unknown) => { appendChildHandler(child); return child; },
      insertBefore: (child: unknown) => { appendChildHandler(child); return child; },
      remove: () => {},
    };
    return el;
  }

  function appendChildHandler(child: unknown): unknown {
    if (!child || typeof child !== 'object') return child;
    const el = child as Record<string, unknown>;
    if (el.tagName !== 'SCRIPT') return child;
    const src = el.src as string | undefined;
    const inline = (el.textContent ?? el.innerHTML) as string | undefined;
    if (src) {
      fetch(src)
        .then((r) => r.text())
        .then((source) => { try { runScript?.(source); } catch (e) { console.error('[threadpeace] sub-script execution failed:', src, e); } })
        .catch((e)   => console.error('[threadpeace] sub-script fetch failed:', src, e));
    } else if (inline?.trim()) {
      try { runScript?.(inline); } catch (e) { console.error('[threadpeace] inline sub-script execution failed:', e); }
    }
    return child;
  }

  const containerAttrs: Record<string, unknown> = {};
  const containerStub: Record<string, unknown> = {
    tagName: 'DIV',
    nodeType: 1,
    parentNode: null,
    innerHTML: '',
    id: '',
    className: '',
    style: {},
    dataset: {},
    getAttribute:    (k: string) => containerAttrs[k] ?? null,
    setAttribute:    (k: string, v: unknown) => { containerAttrs[k] = v; },
    removeAttribute: (k: string) => { delete containerAttrs[k]; },
    hasAttribute:    (k: string) => k in containerAttrs,
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
    appendChild:  (child: unknown) => { appendChildHandler(child); return child; },
    insertBefore: (child: unknown, _ref?: unknown) => { appendChildHandler(child); return child; },
    removeChild: (child: unknown) => child,
    querySelector: () => null,
    querySelectorAll: () => [],
    getElementsByTagName: (tag: string) => {
      const stub = createElementStub(tag);
      stub.parentNode = containerStub;
      return [stub];
    },
    getElementsByClassName: () => [],
    classList: { add: () => {}, remove: () => {}, contains: () => false, toggle: () => {} },
  };

  // document: concrete stubs for DOM-creation methods + proxy fallback for everything else
  const documentTarget = {
    createElement:        (tag: string) => createElementStub(tag),
    createElementNS:      (_ns: string, tag: string) => createElementStub(tag),
    createTextNode:       (text: string) => ({ nodeType: 3, textContent: text }),
    createDocumentFragment: () => ({ appendChild: (c: unknown) => c }),
    getElementById:       () => null,
    getElementsByTagName: (tag: string) => {
      // GTM does getElementsByTagName('script')[0].parentNode.insertBefore(...)
      // Return a stub element whose parentNode can accept new scripts.
      const stub = createElementStub(tag);
      stub.parentNode = containerStub;
      return [stub];
    },
    getElementsByClassName: () => [],
    querySelector:        () => null,
    querySelectorAll:     () => [],
    write:  () => {},
    writeln: () => {},
    open:   () => {},
    close:  () => {},
    head:   containerStub,
    body:   containerStub,
    documentElement: containerStub,
    get scripts() {
      const s = createElementStub('script');
      s.parentNode = containerStub;
      const arr = Object.assign([s], {
        item: (i: number) => (i === 0 ? s : null),
        namedItem: () => null,
      });
      return arr;
    },
    currentScript: null,
    readyState:      'complete',
    visibilityState: 'visible',
    hidden:          false,
    prerendering:    false,
    wasDiscarded:    false,
    hasFocus: () => true,
    featurePolicy: {
      allowedFeatures: () => [],
      allowsFeature: () => false,
      features: () => [],
      getAllowlistForFeature: () => [],
    },
    permissionsPolicy: {
      allowedFeatures: () => [],
      allowsFeature: () => false,
      features: () => [],
      getAllowlistForFeature: () => [],
    },
    characterSet: 'UTF-8',
    charset:      'UTF-8',
    // document.location must return the same locationProxy as window.location —
    // GA4 reads document.location.href to build the collect URL. Without this,
    // it gets a generic proxy from sendBlocking that returns undefined.
    get location()    { return locationProxy; },
    get URL()         { return String(cache.get('location.href').value ?? ''); },
    get documentURI() { return String(cache.get('location.href').value ?? ''); },
    get title()    { return String(cache.get('document.title').value    ?? ''); },
    get domain()   { return String(cache.get('document.domain').value   ?? ''); },
    get referrer() { return String(cache.get('document.referrer').value ?? ''); },
    get cookie()   { return cookieStore.value; },
    set cookie(v: string) {
      cookieStore.value = v;
      send(makeEnvelope('DOM_SET', { path: ['document', 'cookie'], value: v }));
    },
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
  };

  const documentProxy = new Proxy(documentTarget as object, {
    get(target, prop): unknown {
      if (prop === Symbol.toPrimitive) return () => '[object HTMLDocument]';
      if (prop === Symbol.toStringTag)  return 'HTMLDocument';
      if (typeof prop === 'symbol')     return undefined;
      if (prop in target) return (target as Record<string, unknown>)[prop];
      // Fall back to the generic proxy for anything not stubbed
      return new Proxy(
        function () {} as object,
        createProxyHandler({ ...handlerOpts, path: ['document', prop] }),
      );
    },
    set(target, prop, value): boolean {
      if (typeof prop === 'string' && prop in target) {
        (target as Record<string, unknown>)[prop] = value;
        return true;
      }
      send(makeEnvelope('DOM_SET', { path: ['document', prop as string], value }));
      return true;
    },
  });

  const windowProxy = new Proxy(function () {} as object, createProxyHandler({ ...handlerOpts, path: ['window'] }));
  const locationProxy  = new Proxy(function () {} as object, createProxyHandler({ ...handlerOpts, path: ['location'] }));

  const workerFetch = (self as unknown as { fetch?: (u: RequestInfo | URL, i?: RequestInit) => Promise<Response> }).fetch;
  const workerFetchBound = workerFetch?.bind(self);

  class WorkerXMLHttpRequest {
    private method = 'GET';
    private url = '';
    private async = true;
    private headers: Record<string, string> = {};
    readyState = 0;
    status = 0;
    responseText = '';
    onreadystatechange: ((event?: Event) => void) | null = null;
    onload: ((event?: Event) => void) | null = null;
    onerror: ((event?: Event) => void) | null = null;

    open(method: string, url: string, async = true): void {
      this.method = method;
      this.url = String(url);
      this.async = async;
      this.readyState = 1;
      this.onreadystatechange?.();
    }

    setRequestHeader(key: string, value: string): void {
      this.headers[key] = value;
    }

    send(body?: BodyInit | null): void {
      if (!workerFetch) {
        this.onerror?.();
        return;
      }
      workerFetch(this.url, {
        method: this.method,
        body,
        headers: this.headers,
        mode: 'no-cors',
        keepalive: true,
      })
        .then((response) => {
          this.status = response.status;
          this.readyState = 4;
          this.onreadystatechange?.();
          this.onload?.();
        })
        .catch((error: unknown) => {
          console.error('[threadpeace] XMLHttpRequest failed:', this.url, error);
          this.onerror?.();
        });
    }

    addEventListener(type: string, listener: EventListener): void {
      if (type === 'load') this.onload = listener as (event?: Event) => void;
      if (type === 'error') this.onerror = listener as (event?: Event) => void;
      if (type === 'readystatechange') this.onreadystatechange = listener as (event?: Event) => void;
    }

    removeEventListener(): void {}
    abort(): void {}
  }

  class WorkerImage {
    onload: ((event?: Event) => void) | null = null;
    onerror: ((event?: Event) => void) | null = null;
    private currentSrc = '';

    get src(): string {
      return this.currentSrc;
    }

    set src(value: string) {
      this.currentSrc = String(value);
      if (!workerFetch) {
        this.onerror?.();
        return;
      }
      workerFetch(this.currentSrc, { method: 'GET', mode: 'no-cors', keepalive: true })
        .then(() => this.onload?.())
        .catch((error: unknown) => {
          console.error('[threadpeace] Image request failed:', this.currentSrc, error);
          this.onerror?.();
        });
    }
  }

  // Build navigator by copying ALL real worker navigator properties first (Partytown pattern),
  // then overlay our overrides. This gives gtag real userAgentData, real language, etc.
  // without us having to stub every property individually.
  const realWorkerNav = (self as unknown as { navigator?: Record<string, unknown> }).navigator;
  const navBase: Record<string, unknown> = {};
  if (realWorkerNav) {
    try { for (const key in realWorkerNav) { navBase[key] = realWorkerNav[key]; } } catch { /* ignore */ }
  }
  // Use cached init-snapshot values where we have them (more reliable than live worker nav)
  navBase.userAgent    = init.userAgent;
  navBase.language     = init.language;
  navBase.languages    = init.languages ?? [init.language];
  navBase.platform     = init.platform ?? navBase.platform ?? '';
  navBase.cookieEnabled = true;
  navBase.cookieDeprecationLabel = undefined;
  // Ensure userAgentData is always a usable object — GA4 calls .getHighEntropyValues().then(...)
  // If for...in didn't copy it (non-enumerable on WorkerNavigator), provide a safe stub.
  if (!navBase.userAgentData || typeof (navBase.userAgentData as Record<string,unknown>).getHighEntropyValues !== 'function') {
    navBase.userAgentData = { getHighEntropyValues: () => Promise.resolve({}) };
  }
  // sendBeacon: use worker-native fetch (no-cors) so GA can emit beacons even
  // when WorkerNavigator does not expose a native sendBeacon implementation.
  navBase.sendBeacon = (url: string, data?: BodyInit) => {
    if (!workerFetch) return false;
    workerFetch(url, { method: 'POST', body: data, mode: 'no-cors', keepalive: true })
      .catch((e: unknown) => console.error('[threadpeace] sendBeacon failed:', e));
    return true;
  };

  const navigatorProxy = new Proxy(navBase as object, {
    has(_target, prop: string | symbol): boolean {
      if (typeof prop === 'symbol') return false;
      return true;
    },
    get(target, prop): unknown {
      if (prop === Symbol.toPrimitive) return () => undefined;
      if (prop === Symbol.toStringTag) return 'Navigator';
      if (typeof prop === 'symbol') return undefined;
      return (target as Record<string, unknown>)[prop as string];
    },
    set(target, prop, value): boolean {
      if (typeof prop === 'string') (target as Record<string, unknown>)[prop] = value;
      return true;
    },
  });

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
    fetch: workerFetchBound,
    performance: self.performance ?? { now: () => Date.now(), timeOrigin: Date.now() },
    crypto: self.crypto,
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
    XMLHttpRequest: WorkerXMLHttpRequest,
    Image: WorkerImage,
    MutationObserver: undefined,
  };

  // Make window self-referential and alias self/top/parent → context so scripts
  // that check `self===window` or `top===window` (common iframe/worker guards) pass.
  (context as Record<string, unknown>).window = context;
  (context as Record<string, unknown>).self   = context;
  (context as Record<string, unknown>).top    = context;
  (context as Record<string, unknown>).parent = context;

  // window.addEventListener / removeEventListener / dispatchEvent on the context
  // object itself (scripts do `window.addEventListener(...)`, which reads context.*).
  (context as Record<string, unknown>).addEventListener    = () => {};
  (context as Record<string, unknown>).removeEventListener = () => {};
  (context as Record<string, unknown>).dispatchEvent       = () => true;

  // In-memory localStorage / sessionStorage — gtag uses these for client/session IDs.
  // Data is ephemeral per worker lifetime; enough for analytics to initialise without throwing.
  const makeMemStorage = (): Storage => {
    const store: Record<string, string> = {};
    return {
      getItem:    (k) => store[k] ?? null,
      setItem:    (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
      clear:      () => { Object.keys(store).forEach((k) => delete store[k]); },
      get length() { return Object.keys(store).length; },
      key:        (i) => Object.keys(store)[i] ?? null,
    } as Storage;
  };
  (context as Record<string, unknown>).localStorage   = makeMemStorage();
  (context as Record<string, unknown>).sessionStorage = makeMemStorage();

  // Pre-initialize forwarded globals so worker scripts push/call through to main thread.
  // 'dataLayer' becomes a local array whose push() fires DOM_CALL; other keys become
  // forwarding functions. This must happen after context.window = context so that
  // 'window.dataLayer = window.dataLayer || []' in the script keeps the forwarding array.
  for (const configuredKey of (init.forward ?? [])) {
    const key = configuredKey === 'dataLayer.push' ? 'dataLayer' : configuredKey;
    const ctx = context as Record<string, unknown>;
    if (key === 'dataLayer') {
      const localArr: unknown[] = [];
      const toCloneable = (v: unknown): unknown => {
        // arguments objects have a non-enumerable `callee` that structured clone can't handle.
        if (Object.prototype.toString.call(v) === '[object Arguments]')
          return Array.from(v as ArrayLike<unknown>).map(toCloneable);
        if (Array.isArray(v)) return v.map(toCloneable);
        return v;
      };
      const fwdPush = (...args: unknown[]): number => {
        // Keep raw args in localArr (may be Arguments objects). GA4's MC dispatcher routes
        // items by Array.isArray: Arrays → method-call branch (wrong), non-Array objects →
        // gtag-command branch (correct). Converting to plain Arrays breaks GA4 config processing.
        Array.prototype.push.apply(localArr, args);
        // cloneable copy only for postMessage (structured clone can't handle Arguments objects)
        const cloneable = args.map(toCloneable);
        send(makeEnvelope('DOM_CALL', { path: ['dataLayer', 'push'], args: cloneable }));
        return localArr.length;
      };
      Object.defineProperty(localArr, 'push', { value: fwdPush, writable: true, configurable: true });
      ctx[key] = localArr;
    } else {
      ctx[key] = (...args: unknown[]) => {
        send(makeEnvelope('DOM_CALL', { path: [key], args }));
      };
    }
  }

  // Wire up runScript now that context exists — used by sub-script stubs
  runScript = (source: string) => {
    // eslint-disable-next-line no-new-func
    const fn = new Function('__g__', `with(__g__){${source}}`);
    try { fn(context); } catch (e) { console.error('[threadpeace] sub-script execution failed:', e); }
  };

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
    console.error('[threadpeace] DOM proxy request failed:', env.type, path.join('.'), error);
    const response = makeEnvelope(
      'DOM_RESULT',
      { value: undefined, error: error.message } satisfies import('../core/types.js').DomResultPayload,
    );
    response.id = env.id;
    replyFn(response);
  }
}
