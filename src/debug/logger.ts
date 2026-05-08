import { debugBus } from './debug-bus.js';

const P = '[threadpeace]';
const s = (id: string) => id.slice(0, 8);

export function attachLogger(): void {
  debugBus.on('worker:spawn',     e => console.debug(`${P} worker:spawn     id=${s(e.workerId)}`));
  debugBus.on('worker:acquire',   e => console.debug(`${P} worker:acquire   worker=${s(e.workerId)} task=${s(e.taskId)}`));
  debugBus.on('worker:release',   e => console.debug(`${P} worker:release   id=${s(e.workerId)}`));
  debugBus.on('worker:terminate', e => console.debug(`${P} worker:terminate id=${s(e.workerId)}`));
  debugBus.on('task:queue',       e => console.debug(`${P} task:queue       id=${s(e.taskId)}`));
  debugBus.on('task:run',         e => console.debug(`${P} task:run         id=${s(e.taskId)} worker=${s(e.workerId)}`));
  debugBus.on('task:progress',    e => console.debug(`${P} task:progress    id=${s(e.taskId)} ${(e.pct * 100).toFixed(0)}%`));
  debugBus.on('task:complete',    e => console.debug(`${P} task:complete    id=${s(e.taskId)} ${e.durationMs}ms`));
  debugBus.on('task:error',       e => console.warn( `${P} task:error       id=${s(e.taskId)} ${e.message}`));
  debugBus.on('task:cancel',      e => console.debug(`${P} task:cancel      id=${s(e.taskId)}`));
}
