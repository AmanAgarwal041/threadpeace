// Caches immutable (or rarely-changing) DOM property values pre-loaded at
// worker init time to avoid round-trips for frequent reads.

export class ProxyValueCache {
  private store = new Map<string, unknown>();

  set(key: string, value: unknown): void {
    this.store.set(key, value);
  }

  get(key: string): { hit: boolean; value: unknown } {
    if (this.store.has(key)) {
      return { hit: true, value: this.store.get(key) };
    }
    return { hit: false, value: undefined };
  }

  has(key: string): boolean {
    return this.store.has(key);
  }

  invalidate(key: string): void {
    this.store.delete(key);
  }

  clear(): void {
    this.store.clear();
  }
}

// Keys that are immutable after page load — cached permanently
export const STATIC_KEYS = new Set([
  'navigator.userAgent',
  'navigator.language',
  'navigator.languages',
  'navigator.platform',
  'navigator.cookieEnabled',
  'screen.width',
  'screen.height',
  'devicePixelRatio',
  'location.href',
  'location.origin',
  'location.pathname',
  'location.search',
  'location.hash',
  'location.hostname',
  'location.protocol',
  'document.referrer',
  'document.characterSet',
  'document.charset',
  'document.domain',
  'document.title',
  'window.innerWidth',
  'window.innerHeight',
  'window.outerWidth',
  'window.outerHeight',
]);

// Properties that are fire-and-forget (no return value needed)
export const NON_BLOCKING_METHODS = new Set([
  'addEventListener',
  'removeEventListener',
  'dispatchEvent',
  'console.log',
  'console.warn',
  'console.error',
  'console.info',
  'console.debug',
]);
