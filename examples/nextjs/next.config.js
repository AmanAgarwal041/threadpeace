const { withThreadPeace } = require('threadpeace/next');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
};

module.exports = withThreadPeace(nextConfig, {
  forward: ['dataLayer', 'gtag', 'fbq'],
  debug: process.env.NODE_ENV === 'development',
});
