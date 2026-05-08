const features = [
  {
    icon: '⚡',
    bg: 'rgba(99,102,241,0.15)',
    title: 'Script Offloading',
    desc: 'Move any third-party script (GTM, GA, Amplitude, FB Pixel) off the main thread with a single attribute change.',
  },
  {
    icon: '🔁',
    bg: 'rgba(168,85,247,0.15)',
    title: 'Function Offloading',
    desc: 'Wrap any self-contained function with offload() and every call runs transparently in a pooled worker.',
  },
  {
    icon: '📡',
    bg: 'rgba(34,211,238,0.15)',
    title: 'Task Events',
    desc: 'Get real-time progress, completion, and error events via a clean EventEmitter + PromiseLike API.',
  },
  {
    icon: '🔧',
    bg: 'rgba(74,222,128,0.15)',
    title: 'Worker Pool',
    desc: 'Automatic pooling with configurable min/max workers, idle timeouts, and three dispatch strategies.',
  },
  {
    icon: '🛠',
    bg: 'rgba(250,204,21,0.15)',
    title: 'Debug Overlay',
    desc: 'A live in-browser panel showing worker lifecycle events, pool stats, and task timing — zero config.',
  },
  {
    icon: '📦',
    bg: 'rgba(251,146,60,0.15)',
    title: 'Zero Dependencies',
    desc: 'Under 15 KB gzipped. No runtime dependencies. Tree-shakable ESM + CJS with full TypeScript types.',
  },
];

export function FeatureGrid() {
  return (
    <div style={{ marginTop: '1rem' }}>
      <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 800, letterSpacing: '-0.02em', margin: '0 0 0.5rem' }}>
          Everything you need to unblock the main thread
        </h2>
        <p style={{ color: 'var(--nextra-colors-gray-500)', maxWidth: 480, margin: '0 auto', lineHeight: 1.6 }}>
          From analytics offloading to heavy data processing — threadpeace handles both with the same minimal API.
        </p>
      </div>
      <div className="tp-features">
        {features.map((f) => (
          <div key={f.title} className="tp-feature-card">
            <div className="tp-feature-icon" style={{ background: f.bg }}>{f.icon}</div>
            <h3>{f.title}</h3>
            <p>{f.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
