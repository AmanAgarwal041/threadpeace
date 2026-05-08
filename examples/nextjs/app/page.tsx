'use client';

import { useEffect, useRef, useState } from 'react';
import { init, offload, task, debugBus, getPoolStats, mountDebugOverlay } from 'threadpeace';
import type { PoolStats, OverlayHandle } from 'threadpeace';

// Initialise once at module level (safe — init() is idempotent).
// debug: true wires up structured console output automatically.
init({ pool: { min: 1, max: 4 }, comms: 'auto', debug: process.env.NODE_ENV === 'development' });

// Self-contained function — no closure references
const processRows = offload((rows: number[]) => {
  return rows.reduce((acc, n) => acc + n * n, 0);
});

export default function HomePage() {
  const [offloadResult, setOffloadResult] = useState<string>('idle');
  const [progress, setProgress] = useState(0);
  const [taskStatus, setTaskStatus] = useState<string>('idle');
  const [poolStats, setPoolStats] = useState<PoolStats>(() => getPoolStats());
  const handleRef = useRef<ReturnType<typeof task> | null>(null);
  const overlayRef = useRef<OverlayHandle | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== 'development') return;
    // Alt+D toggles the panel; the [−]/[+] button on the panel works too
    overlayRef.current = mountDebugOverlay({
      position: 'bottom-right',
      keyboard: 'Alt+D',
    });
    return () => overlayRef.current?.teardown();
  }, []);

  useEffect(() => {
    const events = ['worker:spawn', 'worker:acquire', 'worker:release', 'worker:terminate'] as const;
    const unsubs = events.map((type) =>
      debugBus.on(type, () => setPoolStats(getPoolStats())),
    );
    return () => unsubs.forEach((fn) => fn());
  }, []);

  async function runOffload() {
    setOffloadResult('running…');
    const rows = Array.from({ length: 500_000 }, (_, i) => i);
    const result = await processRows(rows);
    setOffloadResult(`sum of squares: ${result}`);
  }

  function runTask() {
    setProgress(0);
    setTaskStatus('running…');

    handleRef.current = task(
      (count: number) => {
        for (let i = 0; i < count; i++) {
          let x = 0;
          for (let j = 0; j < 10_000; j++) x += Math.sqrt(j);
          report(i / count);
        }
        return { total: count };
      },
      [100],
    );

    handleRef.current
      .on('progress', (pct) => setProgress(Math.round(pct * 100)))
      .on('complete', (r) => setTaskStatus(`done — ${r.total} steps`))
      .on('error', (e) => setTaskStatus(`error: ${e.message}`));
  }

  function cancelTask() {
    handleRef.current?.cancel();
    setTaskStatus('cancelled');
  }

  return (
    <main style={{ fontFamily: 'sans-serif', padding: '2rem' }}>
      <h1>threadpeace — Next.js App Router demo</h1>

      <section style={{ marginBottom: '1rem', padding: '8px 12px', background: '#f1f5f9', borderRadius: 6, display: 'flex', alignItems: 'center', gap: 16 }}>
        <span>
          <strong>Pool:</strong>{' '}
          workers={poolStats.total} idle={poolStats.idle} busy={poolStats.busy} queued={poolStats.queued}
        </span>
        <button onClick={() => overlayRef.current?.toggle()} style={{ marginLeft: 'auto' }}>
          Toggle debug overlay
        </button>
      </section>

      <section>
        <h2>offload()</h2>
        <button onClick={runOffload}>Run off-thread</button>
        <pre>{offloadResult}</pre>
      </section>

      <section>
        <h2>task() with progress</h2>
        <button onClick={runTask}>Start</button>
        <button onClick={cancelTask}>Cancel</button>
        <progress value={progress} max={100} style={{ display: 'block', width: 300 }} />
        <pre>{taskStatus}</pre>
      </section>
    </main>
  );
}
