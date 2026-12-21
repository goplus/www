import { networkInterfaces } from 'node:os';
import { createMDX } from 'fumadocs-mdx/next';
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_SERVER } from 'next/constants.js';

const withMDX = createMDX();
const pageRoutes = [
  ['/docs', '/docs'],
  ['/en/docs', '/docs'],
  ['/zh-CN/docs', '/zh-CN/docs'],
  ['/blog', '/blog'],
  ['/en/blog', '/blog'],
  ['/zh-CN/blog', '/zh-CN/blog'],
];
/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  experimental: { globalNotFound: true },
  async redirects() {
    return [
      {
        source: '/download',
        destination: '/docs/getting-started/installation',
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      { source: '/en/og/docs/:path*', destination: '/og/docs/:path*' },
      { source: '/AGENTS.md', destination: '/llms.mdx/docs/ai.md' },
      ...['', '/en', '/zh-CN'].flatMap((prefix) => {
        const target = '/api/release-markdown/' + (prefix.slice(1) || 'en');
        return [
          { source: prefix + '/changelog.md', destination: target + '/1' },
          { source: prefix + '/changelog/:page.md', destination: target + '/:page' },
        ];
      }),
      ...pageRoutes.flatMap(([base, target]) => [
        { source: `${base}/:path*/llms-full.txt`, destination: `/llms.mdx${target}/:path*/llms-full.txt` },
        ...['md', 'txt'].flatMap((extension) => [
          { source: `${base}.${extension}`, destination: `/llms.mdx${target}.md` },
          { source: `${base}/:path+.${extension}`, destination: `/llms.mdx${target}/:path+.md` },
        ]),
      ]),
    ];
  },
};

export default async function nextConfig(phase) {
  if (!process.env.VERCEL && (phase === PHASE_PRODUCTION_SERVER || phase === PHASE_DEVELOPMENT_SERVER)) {
    await import('./lib/vary-accept.mjs');
  }
  if (phase !== PHASE_DEVELOPMENT_SERVER) return withMDX(config);

  const allowedDevOrigins = Object.values(networkInterfaces()).flatMap((addresses) =>
    (addresses ?? []).filter(({ family, internal }) => family === 'IPv4' && !internal).map(({ address }) => address),
  );
  return withMDX({ ...config, allowedDevOrigins });
}
