import { init, offload, task, debugBus, getPoolStats, mountDebugOverlay, attachLogger } from '../../dist/index.mjs';

init({
  pool: { min: 1, max: 4 },
  comms: 'auto',
  forward: ['dataLayer', 'gtag', 'fbq'],
  debug: true, // enables structured console output for every worker/task event
});

attachLogger();

// Mount the live overlay panel.
// Alt+D toggles it; the [−]/[+] button in the header also works.
const overlay = mountDebugOverlay({
  position: 'bottom-right',
  maxEvents: 12,
  keyboard: 'Alt+D',   // press Alt+D to toggle open/closed
});

// Programmatic control:
// overlay.close();    // collapse to header bar
// overlay.open();     // expand
// overlay.toggle();   // flip state
// overlay.teardown(); // remove entirely

// Subscribe to individual events independently:
debugBus.on('task:complete', (e) => {
  console.log(`Task ${e.taskId} finished in ${e.durationMs}ms`);
});

// Snapshot the pool at any time:
document.addEventListener('keydown', (ev) => {
  if (ev.key === 'p' && ev.altKey) console.table(getPoolStats());
});

// ---------------------------------------------------------------------------
// offload() — wrap a self-contained function; every call returns a Promise
// ---------------------------------------------------------------------------

const processData = offload((rows) => {
  // Runs entirely in a worker — main thread stays unblocked
  return rows.reduce((acc, n) => acc + n * n, 0);
});

document.getElementById('btn-offload').addEventListener('click', async () => {
  const output = document.getElementById('offload-output');
  output.textContent = 'running…';

  const rows = Array.from({ length: 1_000_000 }, (_, i) => i);
  const result = await processData(rows);
  output.textContent = `sum of squares: ${result}`;
});

// ---------------------------------------------------------------------------
// task() — long job with progress events + cancellation
// ---------------------------------------------------------------------------

let activeHandle = null;

document.getElementById('btn-task').addEventListener('click', () => {
  const progressEl = document.getElementById('task-progress');
  const output = document.getElementById('task-output');
  const cancelBtn = document.getElementById('btn-cancel');

  progressEl.value = 0;
  output.textContent = 'running…';
  cancelBtn.disabled = false;

  activeHandle = task(
    (count) => {
      for (let i = 0; i < count; i++) {
        // Simulate work
        let x = 0;
        for (let j = 0; j < 10_000; j++) x += Math.sqrt(j);
        report(i / count, { step: i });
      }
      return { total: count };
    },
    [200],
  );

  activeHandle
    .on('progress', (pct) => {
      progressEl.value = Math.round(pct * 100);
    })
    .on('complete', (result) => {
      output.textContent = `done — ${result.total} steps completed`;
      cancelBtn.disabled = true;
    })
    .on('error', (err) => {
      output.textContent = `error: ${err.message}`;
      cancelBtn.disabled = true;
    });
});

document.getElementById('btn-cancel').addEventListener('click', () => {
  activeHandle?.cancel();
  document.getElementById('task-output').textContent = 'cancelled';
  document.getElementById('btn-cancel').disabled = true;
});
