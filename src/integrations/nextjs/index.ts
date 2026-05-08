// Server-safe exports — safe to use in Next.js server components, _document, or layout.tsx
// No React hooks; no 'use client' needed on the consumer side.
export { withThreadPeace } from './config.js';
export { ThreadPeaceScript } from './script.js';
export type { ThreadPeaceScriptProps } from './script.js';
