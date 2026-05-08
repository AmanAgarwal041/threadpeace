import Link from 'next/link';

export function HeroSection() {
  return (
    <div className="tp-hero">
      <div className="tp-hero-eyebrow">
        <span>✦</span> Zero dependencies · TypeScript-first · &lt;15 KB gzipped
      </div>

      <h1 className="tp-hero-title">
        Move <span className="tp-gradient-text">any code</span> off<br />the main thread
      </h1>

      <p className="tp-hero-sub">
        One attribute swap for third-party scripts. One function call for your
        own code. No build changes. No worker files. No compromises.
      </p>

      <div className="tp-hero-badges">
        <span className="tp-badge"><span className="dot" />Workers ready</span>
        <span className="tp-badge">Works with Next.js · Vite · Remix · Astro</span>
        <span className="tp-badge">GTM · GA · Amplitude · FB Pixel · TikTok</span>
      </div>

      <div className="tp-cta-row">
        <Link href="/getting-started" className="tp-btn tp-btn-primary">
          Get started →
        </Link>
        <a
          href="https://github.com/AmanAgarwal041/threadpeace"
          target="_blank"
          rel="noreferrer"
          className="tp-btn tp-btn-secondary"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
          </svg>
          GitHub
        </a>
      </div>

      <div style={{ maxWidth: 620, margin: '0 auto', borderRadius: 12, overflow: 'hidden', border: '1px solid rgba(99,102,241,0.2)' }}>
        <div style={{ padding: '8px 16px', background: 'rgba(99,102,241,0.1)', display: 'flex', alignItems: 'center', gap: 6, borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#f87171', display: 'inline-block' }} />
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#facc15', display: 'inline-block' }} />
          <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#4ade80', display: 'inline-block' }} />
          <span style={{ fontSize: '0.78rem', color: 'rgba(255,255,255,0.3)', marginLeft: 8 }}>threadpeace — before / after</span>
        </div>
        <div style={{ background: 'rgba(10,10,12,0.85)', padding: '1.2rem 1.4rem', fontFamily: 'var(--font-mono,monospace)', fontSize: '0.82rem', lineHeight: 1.7 }}>
          <div style={{ color: '#475569', marginBottom: '0.6rem' }}>{'// Before — blocks the main thread'}</div>
          <div><span style={{ color: '#f87171' }}>{'<script'}</span> <span style={{ color: '#facc15' }}>src</span><span style={{ color: '#94a3b8' }}>=</span><span style={{ color: '#4ade80' }}>"https://www.googletagmanager.com/gtag/js"</span><span style={{ color: '#f87171' }}>{'/>'}</span></div>
          <div style={{ marginTop: '1rem', color: '#475569', marginBottom: '0.6rem' }}>{'// After — one attribute change'}</div>
          <div><span style={{ color: '#f87171' }}>{'<script'}</span> <span style={{ color: '#a78bfa' }}>type</span><span style={{ color: '#94a3b8' }}>=</span><span style={{ color: '#4ade80' }}>"threadpeace"</span> <span style={{ color: '#facc15' }}>src</span><span style={{ color: '#94a3b8' }}>=</span><span style={{ color: '#4ade80' }}>"https://www.googletagmanager.com/gtag/js"</span><span style={{ color: '#f87171' }}>{'/>'}</span></div>
        </div>
      </div>
    </div>
  );
}
