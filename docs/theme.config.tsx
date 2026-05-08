import { useRouter } from 'next/router';
import { useConfig, type DocsThemeConfig } from 'nextra-theme-docs';

const Logo = () => (
  <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '1.1rem' }}>
    <span style={{ fontSize: '1.4rem', lineHeight: 1 }}>🧵</span>
    <span style={{
      background: 'linear-gradient(135deg, #6366f1 0%, #a855f7 50%, #22d3ee 100%)',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      backgroundClip: 'text',
    }}>
      threadpeace
    </span>
  </span>
);

const config: DocsThemeConfig = {
  logo: <Logo />,
  project: {
    link: 'https://github.com/AmanAgarwal041/threadpeace',
  },
  docsRepositoryBase: 'https://github.com/AmanAgarwal041/threadpeace/tree/main/docs',
  useNextSeoProps() {
    const { asPath } = useRouter();
    if (asPath === '/') {
      return { titleTemplate: 'threadpeace — Move any code off the main thread' };
    }
    return { titleTemplate: '%s — threadpeace' };
  },
  head() {
    const { frontMatter } = useConfig();
    return (
      <>
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <meta name="description" content={frontMatter.description ?? 'Move any code off the main thread with one attribute change or one function call.'} />
        <meta property="og:title" content={frontMatter.title ?? 'threadpeace'} />
        <meta property="og:description" content={frontMatter.description ?? 'Move any code off the main thread with minimal code changes.'} />
        <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🧵</text></svg>" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet" />
      </>
    );
  },
  primaryHue: 245,
  primarySaturation: 80,
  sidebar: {
    titleComponent({ title }) {
      return <span style={{ fontWeight: 500 }}>{title}</span>;
    },
    defaultMenuCollapseLevel: 1,
    toggleButton: true,
  },
  toc: {
    backToTop: true,
    title: 'On this page',
  },
  editLink: { text: 'Edit this page on GitHub' },
  feedback: { content: 'Question? Give us feedback →', labels: 'feedback' },
  footer: {
    text: (
      <span style={{ fontSize: '0.85rem', color: 'var(--nextra-colors-gray-500)' }}>
        MIT {new Date().getFullYear()} ·{' '}
        <a href="https://github.com/AmanAgarwal041/threadpeace" target="_blank" rel="noreferrer" style={{ textDecoration: 'underline' }}>
          threadpeace
        </a>
      </span>
    ),
  },
  navigation: { prev: true, next: true },
  darkMode: true,
};

export default config;
