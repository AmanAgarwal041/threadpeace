type Support = 'yes' | 'no' | 'partial';

const Check = ({ v }: { v: Support }) => {
  if (v === 'yes')     return <span style={{ color: '#4ade80', fontWeight: 600 }}>✓</span>;
  if (v === 'partial') return <span style={{ color: '#facc15', fontWeight: 600 }}>~</span>;
  return <span style={{ color: 'rgba(255,255,255,0.2)' }}>—</span>;
};

const tools = [
  { name: 'threadpeace', highlight: true },
  { name: 'Partytown' },
  { name: 'Comlink' },
  { name: 'workerize' },
  { name: 'workerpool' },
];

const features: { label: string; desc: string; values: Support[]; sizes?: string[] }[] = [
  {
    label: 'Script offloading',
    desc: 'Move third-party scripts (GTM, GA, etc.) to a worker via an HTML attribute',
    values: ['yes', 'yes', 'no', 'no', 'no'],
  },
  {
    label: 'Function offloading',
    desc: 'Run any function in a worker with the same call interface',
    values: ['yes', 'no', 'yes', 'yes', 'yes'],
  },
  {
    label: 'Worker pool',
    desc: 'Automatic pooling with min/max, idle timeouts, and dispatch strategies',
    values: ['yes', 'no', 'no', 'no', 'yes'],
  },
  {
    label: 'Progress events',
    desc: 'Stream real-time progress (0–100%) from inside a running task',
    values: ['yes', 'no', 'no', 'no', 'yes'],
  },
  {
    label: 'Cancellation',
    desc: 'Cancel a queued or running task and get a typed CancelledError',
    values: ['yes', 'no', 'no', 'no', 'yes'],
  },
  {
    label: 'Module proxy',
    desc: 'Load an entire module into a worker; call exports as typed async functions',
    values: ['yes', 'no', 'yes', 'no', 'yes'],
  },
  {
    label: 'DOM proxy',
    desc: 'Proxy window/document/navigator so third-party scripts run unmodified',
    values: ['yes', 'yes', 'no', 'no', 'no'],
  },
  {
    label: 'Debug overlay',
    desc: 'Live in-browser panel with pool stats, event log, and keyboard shortcut',
    values: ['yes', 'no', 'no', 'no', 'no'],
  },
  {
    label: 'TypeScript-first',
    desc: 'Full generics, inferred return types, typed events',
    values: ['yes', 'partial', 'yes', 'yes', 'yes'],
  },
  {
    label: 'Zero dependencies',
    desc: 'No runtime dependencies',
    values: ['yes', 'no', 'yes', 'yes', 'no'],
  },
  {
    label: 'Bundle size',
    desc: 'Approximate gzipped size',
    values: ['yes', 'yes', 'yes', 'yes', 'yes'], // used as spacer
    sizes: ['~15 KB', '~17 KB', '~2 KB', '~1 KB', '~14 KB'],
  },
];

export function ComparisonTable() {
  return (
    <div style={{ margin: '3rem 0', overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
        <thead>
          <tr>
            <th style={{
              textAlign: 'left', padding: '10px 14px',
              fontWeight: 700, fontSize: '0.78rem', textTransform: 'uppercase',
              letterSpacing: '0.05em', color: 'var(--nextra-colors-gray-400)',
              borderBottom: '1px solid rgba(255,255,255,0.1)', minWidth: 180,
            }}>
              Feature
            </th>
            {tools.map((t) => (
              <th key={t.name} style={{
                textAlign: 'center', padding: '10px 14px',
                fontWeight: 700, fontSize: '0.82rem',
                color: t.highlight ? '#a78bfa' : 'var(--nextra-colors-gray-300)',
                borderBottom: '1px solid rgba(255,255,255,0.1)',
                background: t.highlight ? 'rgba(99,102,241,0.06)' : 'transparent',
                minWidth: 100,
              }}>
                {t.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {features.map((f, i) => (
            <tr key={f.label} style={{ background: i % 2 === 0 ? 'rgba(255,255,255,0.01)' : 'transparent' }}>
              <td style={{ padding: '9px 14px', borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                <div style={{ fontWeight: 600, color: 'var(--nextra-colors-gray-200)', marginBottom: 2 }}>{f.label}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--nextra-colors-gray-500)', lineHeight: 1.4 }}>{f.desc}</div>
              </td>
              {tools.map((t, ti) => (
                <td key={t.name} style={{
                  textAlign: 'center', padding: '9px 14px',
                  borderBottom: '1px solid rgba(255,255,255,0.04)',
                  background: t.highlight ? 'rgba(99,102,241,0.04)' : 'transparent',
                  fontSize: '0.9rem',
                }}>
                  {f.sizes
                    ? <span style={{ fontFamily: 'var(--font-mono,monospace)', fontSize: '0.78rem', color: ti === 0 ? '#4ade80' : 'var(--nextra-colors-gray-400)' }}>{f.sizes[ti]}</span>
                    : <Check v={f.values[ti]} />
                  }
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p style={{ fontSize: '0.78rem', color: 'var(--nextra-colors-gray-500)', marginTop: '0.75rem' }}>
        ✓ = full support · ~ = partial/types only · — = not supported. Bundle sizes are approximate gzipped estimates.
      </p>
    </div>
  );
}
