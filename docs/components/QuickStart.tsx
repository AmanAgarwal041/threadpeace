import { useState } from 'react';

const tabs = [
  {
    label: 'npm',
    code: `npm install threadpeace`,
  },
  {
    label: 'Script offload',
    code: `<!-- Before: blocks the main thread -->
<script src="https://www.googletagmanager.com/gtag/js?id=G-XXXX"></script>

<!-- After: run loader and config in a worker -->
<script type="threadpeace"
        src="https://www.googletagmanager.com/gtag/js?id=G-XXXX">
</script>
<script type="threadpeace">
  window.dataLayer = window.dataLayer || [];
  function gtag(){ window.dataLayer.push(arguments); }
  gtag('js', new Date());
  gtag('config', 'G-XXXX');
</script>`,
  },
  {
    label: 'Function offload',
    code: `import { init, offload } from 'threadpeace';

init({ pool: { min: 1, max: 4 } });

// Self-contained function — runs in a pooled worker
const processData = offload(async (rows: number[]) => {
  return rows.reduce((acc, n) => acc + n * n, 0);
});

const result = await processData(myLargeArray);`,
  },
  {
    label: 'Task events',
    code: `import { task } from 'threadpeace';

const handle = task(
  (count: number) => {
    for (let i = 0; i < count; i++) {
      heavyWork(i);
      report(i / count); // send progress
    }
    return { done: count };
  },
  [10_000],
);

handle
  .on('progress', (pct) => progressBar.set(pct))
  .on('complete', (result) => show(result))
  .on('error', (err) => handleError(err));

// Or just await it:
const result = await handle;`,
  },
];

export function QuickStart() {
  const [active, setActive] = useState(0);

  return (
    <div className="tp-quickstart">
      <h2>Quick start</h2>
      <div style={{ display: 'flex', gap: 6, marginBottom: '1rem', flexWrap: 'wrap' }}>
        {tabs.map((t, i) => (
          <button
            key={t.label}
            onClick={() => setActive(i)}
            style={{
              padding: '5px 14px',
              borderRadius: 6,
              border: '1px solid',
              borderColor: active === i ? 'rgba(99,102,241,0.6)' : 'rgba(255,255,255,0.1)',
              background: active === i ? 'rgba(99,102,241,0.15)' : 'transparent',
              color: active === i ? '#a78bfa' : 'var(--nextra-colors-gray-400)',
              fontSize: '0.82rem',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'all 0.15s',
              fontFamily: 'inherit',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
      <pre style={{
        margin: 0,
        padding: '1.1rem 1.25rem',
        borderRadius: 8,
        background: 'rgba(0,0,0,0.4)',
        border: '1px solid rgba(255,255,255,0.07)',
        fontFamily: 'var(--font-mono, monospace)',
        fontSize: '0.835rem',
        lineHeight: 1.7,
        overflowX: 'auto',
        color: '#e2e8f0',
        whiteSpace: 'pre',
      }}>
        <code>{tabs[active].code}</code>
      </pre>
    </div>
  );
}
