const withNextra = require('nextra')({
  theme: 'nextra-theme-docs',
  themeConfig: './theme.config.tsx',
  defaultShowCopyCode: true,
});

module.exports = withNextra({
  reactStrictMode: true,
  output: 'export',
  images: { unoptimized: true },
  // Trailing slash for Cloudflare Pages compatibility
  trailingSlash: true,
});
