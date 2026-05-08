const rows = [
  { script: 'Google Tag Manager',  verdict: 'full',    notes: 'Add dataLayer to forward[]' },
  { script: 'Google Analytics (GA4)', verdict: 'full', notes: '' },
  { script: 'Amplitude',           verdict: 'full',    notes: '' },
  { script: 'Facebook Pixel',      verdict: 'proxy',   notes: 'Requires a CORS reverse proxy' },
  { script: 'Twitter/X Pixel',     verdict: 'full',    notes: '' },
  { script: 'TikTok Pixel',        verdict: 'full',    notes: '' },
  { script: 'Chartbeat',           verdict: 'full',    notes: 'Enable noCookies mode' },
  { script: 'Sovrn / Ad-tech',     verdict: 'partial', notes: 'Start with loadOnMainThread, validate first' },
];

const Tag = ({ type }: { type: 'full' | 'partial' | 'proxy' }) => {
  const map = {
    full:    { cls: 'tp-tag-green',  icon: '✓', label: 'Works out of the box' },
    partial: { cls: 'tp-tag-yellow', icon: '◐', label: 'Partial support' },
    proxy:   { cls: 'tp-tag-blue',   icon: '⇄', label: 'Needs proxy' },
  };
  const { cls, icon, label } = map[type];
  return <span className={`tp-tag ${cls}`} title={label}>{icon} {label}</span>;
};

export function CompatTable() {
  return (
    <div style={{ margin: '3rem 0' }}>
      <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
        <h2 style={{ fontSize: '1.4rem', fontWeight: 800, letterSpacing: '-0.02em', margin: '0 0 0.4rem' }}>
          Third-party script compatibility
        </h2>
        <p style={{ color: 'var(--nextra-colors-gray-500)', lineHeight: 1.6, margin: 0 }}>
          Most analytics and tracking scripts work out of the box.
        </p>
      </div>
      <div style={{ overflowX: 'auto', borderRadius: 10, border: '1px solid rgba(255,255,255,0.08)' }}>
        <table className="tp-compat-table">
          <thead>
            <tr>
              <th>Script</th>
              <th>Status</th>
              <th>Notes</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.script}>
                <td style={{ fontWeight: 500 }}>{r.script}</td>
                <td><Tag type={r.verdict as 'full' | 'partial' | 'proxy'} /></td>
                <td style={{ fontSize: '0.8rem', color: 'var(--nextra-colors-gray-500)' }}>{r.notes || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p style={{ fontSize: '0.8rem', color: 'var(--nextra-colors-gray-500)', marginTop: '0.75rem' }}>
        See the <a href="/features/script-offloading#cors-proxy" style={{ textDecoration: 'underline' }}>CORS proxy guide</a> for Facebook Pixel setup.
      </p>
    </div>
  );
}
