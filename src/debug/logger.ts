import { debugBus, type DebugEvent } from './debug-bus.js';

const s = (id: string) => id.slice(0, 8);
let attached = false;

const LABEL_STYLE = [
  'background:#111827',
  'color:#f8fafc',
  'border-radius:999px',
  'padding:2px 7px',
  'font-weight:700',
].join(';');

const RESET = '';

const EVENT_STYLE: Record<DebugEvent['type'], string> = {
  'worker:spawn':     'background:#2563eb;color:#eff6ff;border-radius:999px;padding:2px 7px;font-weight:700',
  'worker:acquire':   'background:#0891b2;color:#ecfeff;border-radius:999px;padding:2px 7px;font-weight:700',
  'worker:release':   'background:#16a34a;color:#f0fdf4;border-radius:999px;padding:2px 7px;font-weight:700',
  'worker:terminate': 'background:#7c3aed;color:#f5f3ff;border-radius:999px;padding:2px 7px;font-weight:700',
  'task:queue':       'background:#ca8a04;color:#fefce8;border-radius:999px;padding:2px 7px;font-weight:700',
  'task:run':         'background:#0284c7;color:#f0f9ff;border-radius:999px;padding:2px 7px;font-weight:700',
  'task:progress':    'background:#4f46e5;color:#eef2ff;border-radius:999px;padding:2px 7px;font-weight:700',
  'task:complete':    'background:#15803d;color:#f0fdf4;border-radius:999px;padding:2px 7px;font-weight:700',
  'task:error':       'background:#dc2626;color:#fef2f2;border-radius:999px;padding:2px 7px;font-weight:700',
  'task:cancel':      'background:#ea580c;color:#fff7ed;border-radius:999px;padding:2px 7px;font-weight:700',
};

function detail(e: DebugEvent): string {
  switch (e.type) {
    case 'worker:spawn':     return `id=${s(e.workerId)}`;
    case 'worker:acquire':   return `worker=${s(e.workerId)} task=${s(e.taskId)}`;
    case 'worker:release':   return `id=${s(e.workerId)}`;
    case 'worker:terminate': return `id=${s(e.workerId)}`;
    case 'task:queue':       return `id=${s(e.taskId)}`;
    case 'task:run':         return `id=${s(e.taskId)} worker=${s(e.workerId)}`;
    case 'task:progress':    return `id=${s(e.taskId)} ${(e.pct * 100).toFixed(0)}%`;
    case 'task:complete':    return `id=${s(e.taskId)} ${e.durationMs}ms`;
    case 'task:error':       return `id=${s(e.taskId)} ${e.message}`;
    case 'task:cancel':      return `id=${s(e.taskId)}`;
  }
}

function logEvent(e: DebugEvent): void {
  const method = e.type === 'task:error' ? console.warn : console.debug;
  method(
    '%c🧵 Threadpeace%c %c%s%c %s',
    LABEL_STYLE,
    RESET,
    EVENT_STYLE[e.type],
    e.type,
    RESET,
    detail(e),
  );
}

export function attachLogger(options: { replayHistory?: boolean } = {}): void {
  if (attached) return;
  attached = true;

  if (options.replayHistory ?? true) {
    debugBus.getHistory().forEach(logEvent);
  }

  debugBus.on('worker:spawn', logEvent);
  debugBus.on('worker:acquire', logEvent);
  debugBus.on('worker:release', logEvent);
  debugBus.on('worker:terminate', logEvent);
  debugBus.on('task:queue', logEvent);
  debugBus.on('task:run', logEvent);
  debugBus.on('task:progress', logEvent);
  debugBus.on('task:complete', logEvent);
  debugBus.on('task:error', logEvent);
  debugBus.on('task:cancel', logEvent);
}
