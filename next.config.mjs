import { fileURLToPath } from 'node:url';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // "pnpm dev:real" uses its own folder, so it can run next to the normal development server.
  distDir: process.env.NEXT_DIST_DIR ?? '.next',
  // Development only: the browser sees one address for app and API, as on a real server.
  rewrites: async () => (process.env.API_PROXY ? [{ source: '/api/v1/:path*', destination: `${process.env.API_PROXY}/api/v1/:path*` }] : []),
  // The monorepo root; without this Next picks up unrelated lockfiles higher up the disk.
  outputFileTracingRoot: fileURLToPath(new URL('../../', import.meta.url)),
  // Shared workspace packages ship as source; Next compiles them.
  transpilePackages: ['@glasfaser/api-client', '@glasfaser/contracts', '@glasfaser/i18n'],
};

export default nextConfig;
