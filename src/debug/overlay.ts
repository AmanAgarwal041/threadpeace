import { debugBus, type DebugEvent, type DebugEventType } from './debug-bus.js';
import { getPoolStats, type PoolStats } from './stats.js';

export interface OverlayOptions {
  position?: 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left';
  /** Max activity rows shown at once. Default: 10 */
  maxEvents?: number;
  /** Start collapsed. Default: false (open) */
  defaultOpen?: boolean;
  /**
   * Keyboard shortcut to toggle the overlay, e.g. 'Alt+D' or 'Shift+Alt+T'.
   * Set to false to disable. Default: false.
   */
  keyboard?: string | false;
}

export interface OverlayHandle {
  /** Show the panel body */
  open(): void;
  /** Collapse the panel to just the header bar */
  close(): void;
  /** Toggle between open and collapsed */
  toggle(): void;
  /** Remove the panel from the DOM and clean up all listeners */
  teardown(): void;
}

interface LogRow {
  ts: number;
  type: DebugEventType;
  detail: string;
}

interface ParsedShortcut {
  alt: boolean;
  ctrl: boolean;
  shift: boolean;
  meta: boolean;
  key: string;
}

const POSITION_STYLES: Record<NonNullable<OverlayOptions['position']>, string> = {
  'bottom-right': 'bottom:12px;right:12px',
  'bottom-left':  'bottom:12px;left:12px',
  'top-right':    'top:12px;right:12px',
  'top-left':     'top:12px;left:12px',
};

const EVENT_COLOR: Partial<Record<DebugEventType, string>> = {
  'task:complete':    '#4ade80',
  'task:error':       '#f87171',
  'task:cancel':      '#facc15',
  'worker:spawn':     '#60a5fa',
  'worker:terminate': '#a78bfa',
};

function formatDetail(e: DebugEvent): string {
  switch (e.type) {
    case 'worker:spawn':     return `id=${e.workerId.slice(0, 8)}`;
    case 'worker:acquire':   return `worker=${e.workerId.slice(0, 8)} task=${e.taskId.slice(0, 8)}`;
    case 'worker:release':   return `id=${e.workerId.slice(0, 8)}`;
    case 'worker:terminate': return `id=${e.workerId.slice(0, 8)}`;
    case 'task:queue':       return `id=${e.taskId.slice(0, 8)}`;
    case 'task:run':         return `id=${e.taskId.slice(0, 8)} on=${e.workerId.slice(0, 8)}`;
    case 'task:progress':    return `id=${e.taskId.slice(0, 8)} ${(e.pct * 100).toFixed(0)}%`;
    case 'task:complete':    return `id=${e.taskId.slice(0, 8)} ${e.durationMs}ms`;
    case 'task:error':       return `id=${e.taskId.slice(0, 8)} ${e.message}`;
    case 'task:cancel':      return `id=${e.taskId.slice(0, 8)}`;
  }
}

function statsBar(stats: PoolStats): string {
  return [
    `<span style="color:#60a5fa">workers: ${stats.total}</span>`,
    `<span style="color:#4ade80">idle: ${stats.idle}</span>`,
    `<span style="color:#facc15">busy: ${stats.busy}</span>`,
    stats.queued > 0 ? `<span style="color:#f87171">queued: ${stats.queued}</span>` : '',
  ].filter(Boolean).join('  ');
}

function parseShortcut(raw: string): ParsedShortcut {
  const parts = raw.split('+').map((p) => p.trim().toLowerCase());
  return {
    alt:   parts.includes('alt'),
    ctrl:  parts.includes('ctrl') || parts.includes('control'),
    shift: parts.includes('shift'),
    meta:  parts.includes('meta') || parts.includes('cmd'),
    key:   parts.find((p) => !['alt', 'ctrl', 'control', 'shift', 'meta', 'cmd'].includes(p)) ?? '',
  };
}

function matchesShortcut(e: KeyboardEvent, s: ParsedShortcut): boolean {
  return (
    e.altKey   === s.alt  &&
    e.ctrlKey  === s.ctrl &&
    e.shiftKey === s.shift &&
    e.metaKey  === s.meta &&
    e.key.toLowerCase() === s.key
  );
}

/**
 * Mounts a live debug panel in the browser showing pool stats and recent task events.
 * Returns an OverlayHandle with open/close/toggle/teardown methods.
 *
 * @example
 * const overlay = mountDebugOverlay({ position: 'bottom-right', keyboard: 'Alt+D' });
 * overlay.toggle();   // collapse/expand
 * overlay.teardown(); // remove completely
 */
export function mountDebugOverlay(options: OverlayOptions = {}): OverlayHandle {
  if (typeof document === 'undefined') {
    console.warn('[threadpeace] mountDebugOverlay() called outside a browser environment');
    return { open: () => {}, close: () => {}, toggle: () => {}, teardown: () => {} };
  }

  const { position = 'bottom-right', maxEvents = 10, defaultOpen = true, keyboard = false } = options;
  const posStyle = POSITION_STYLES[position];

  // ── Panel shell ────────────────────────────────────────────────────────────
  const panel = document.createElement('div');
  panel.setAttribute('data-threadpeace-overlay', '');
  panel.style.cssText = [
    'position:fixed',
    posStyle,
    'z-index:2147483647',
    'min-width:320px',
    'max-width:480px',
    'background:rgba(15,15,20,0.92)',
    'color:#e2e8f0',
    'font:12px/1.5 monospace',
    'border:1px solid rgba(255,255,255,0.1)',
    'border-radius:8px',
    'padding:10px 12px',
    'backdrop-filter:blur(4px)',
    'pointer-events:none',
    'user-select:none',
  ].join(';');

  // ── Header row (title + toggle button) ────────────────────────────────────
  const headerEl = document.createElement('div');
  headerEl.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:6px';

  const titleEl = document.createElement('span');
  titleEl.style.cssText = 'font-weight:bold;color:#94a3b8;letter-spacing:0.04em';
  titleEl.textContent = 'threadpeace debug';

  const toggleBtn = document.createElement('button');
  toggleBtn.style.cssText = [
    'background:none',
    'border:1px solid rgba(255,255,255,0.15)',
    'color:#94a3b8',
    'cursor:pointer',
    'font:11px/1 monospace',
    'padding:2px 7px',
    'border-radius:4px',
    'pointer-events:auto',   // clickable even though parent has pointer-events:none
    'transition:color 0.15s,border-color 0.15s',
  ].join(';');
  toggleBtn.setAttribute('aria-label', 'Toggle threadpeace debug panel');

  headerEl.appendChild(titleEl);
  headerEl.appendChild(toggleBtn);

  // ── Body (stats + log) ─────────────────────────────────────────────────────
  const bodyEl = document.createElement('div');

  const statsEl = document.createElement('div');
  statsEl.style.cssText = 'margin-bottom:8px;line-height:1.8';

  const divider = document.createElement('div');
  divider.style.cssText = 'border-top:1px solid rgba(255,255,255,0.1);margin-bottom:6px';

  const logEl = document.createElement('div');

  bodyEl.appendChild(statsEl);
  bodyEl.appendChild(divider);
  bodyEl.appendChild(logEl);

  panel.appendChild(headerEl);
  panel.appendChild(bodyEl);
  document.body.appendChild(panel);

  // ── Rendering ──────────────────────────────────────────────────────────────
  const log: LogRow[] = debugBus.getHistory().map((e) => ({
    ts: Date.now(),
    type: e.type,
    detail: formatDetail(e),
  }));

  // Last-rendered snapshots — DOM is only written when values actually change.
  let lastStatsHtml = '';
  let lastLogHtml = '';

  function renderNow() {
    const stats = getPoolStats();
    const nextStatsHtml = statsBar(stats);
    if (nextStatsHtml !== lastStatsHtml) {
      statsEl.innerHTML = nextStatsHtml;
      lastStatsHtml = nextStatsHtml;
    }

    const nextLogHtml = log
      .slice(-maxEvents)
      .reverse()
      .map((row) => {
        const color = EVENT_COLOR[row.type] ?? '#94a3b8';
        const time = new Date(row.ts).toLocaleTimeString('en', { hour12: false });
        return (
          `<div style="color:${color};white-space:nowrap;overflow:hidden;text-overflow:ellipsis">` +
          `<span style="color:#475569">${time}</span>  ` +
          `<span style="min-width:140px;display:inline-block">${row.type}</span>` +
          `<span style="color:#94a3b8"> ${row.detail}</span>` +
          `</div>`
        );
      })
      .join('');
    if (nextLogHtml !== lastLogHtml) {
      logEl.innerHTML = nextLogHtml;
      lastLogHtml = nextLogHtml;
    }
  }

  // Single dirty-flag render path. All sources of potential change (debug events,
  // interval ticks, open()) funnel here. One RAF per frame maximum; DOM writes only
  // happen when content actually changed, so idle periods cost nothing.
  let rafPending = false;

  function markDirty() {
    if (!isOpen || rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      if (isOpen) renderNow();
    });
  }

  // ── Event subscriptions ────────────────────────────────────────────────────
  const allTypes: DebugEventType[] = [
    'worker:spawn', 'worker:acquire', 'worker:release', 'worker:terminate',
    'task:queue', 'task:run', 'task:progress', 'task:complete', 'task:error', 'task:cancel',
  ];

  const unsubscribers = allTypes.map((type) =>
    debugBus.on(type as DebugEventType, (e) => {
      log.push({ ts: Date.now(), type: e.type, detail: formatDetail(e) });
      markDirty();
    }),
  );

  // ── Interval — keeps stats live during long-running tasks ──────────────────
  // Uses markDirty() so it shares the RAF path and is skipped when nothing changed.
  let timer: ReturnType<typeof setInterval> | null = null;

  function resumeTimer() {
    if (timer) return;
    timer = setInterval(markDirty, 500);
  }

  function pauseTimer() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  // ── Open / close state ─────────────────────────────────────────────────────
  let isOpen = defaultOpen;

  function applyState() {
    bodyEl.style.display = isOpen ? 'block' : 'none';
    toggleBtn.textContent = isOpen ? '−' : '+';
    toggleBtn.title = isOpen ? 'Collapse panel' : 'Expand panel';
  }

  function open() {
    isOpen = true;
    applyState();
    markDirty();
    resumeTimer();
  }

  function close() {
    isOpen = false;
    applyState();
    pauseTimer();
  }

  function toggle() {
    isOpen ? close() : open();
  }

  toggleBtn.addEventListener('click', toggle);

  // ── Keyboard shortcut ──────────────────────────────────────────────────────
  let keyHandler: ((e: KeyboardEvent) => void) | null = null;
  if (keyboard) {
    const shortcut = parseShortcut(keyboard);
    keyHandler = (e: KeyboardEvent) => {
      if (matchesShortcut(e, shortcut)) {
        e.preventDefault();
        toggle();
      }
    };
    document.addEventListener('keydown', keyHandler);
  }

  // ── Initial paint ──────────────────────────────────────────────────────────
  applyState();
  if (isOpen) {
    renderNow();
    resumeTimer();
  }

  // ── Teardown ───────────────────────────────────────────────────────────────
  function teardown() {
    pauseTimer();
    unsubscribers.forEach((fn) => fn());
    if (keyHandler) document.removeEventListener('keydown', keyHandler);
    panel.remove();
  }

  return { open, close, toggle, teardown };
}
