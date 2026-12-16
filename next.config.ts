import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  htmlLimitedBots: /.*/, // titles and descriptions are always inside <head>, for everyone
  skipTrailingSlashRedirect: true, // src/proxy.ts does this in one step together with the redirects
  serverExternalPackages: ['mongodb', 'sharp', 'sanitize-html'],
  images: { formats: ['image/webp'], deviceSizes: [390, 640, 828, 1080, 1440, 1920], imageSizes: [64, 104, 128, 210, 320], minimumCacheTTL: 2678400 },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000' }
        ]
      },
      { source: '/:file(site|threads).js', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: '/img/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }] }
    ];
  }
};
export default config;
