const isProduction = process.env.NODE_ENV === 'production'

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "form-action 'self'",
  // Next.js still emits inline bootstrapping scripts unless a nonce-based CSP is wired through middleware.
  // Keep eval blocked in production; allow only same-origin and inline scripts needed for hydration.
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https: wss:",
  "media-src 'self' https: blob:",
  "worker-src 'self' blob:",
  "upgrade-insecure-requests",
].join('; ')

const securityHeaders = [
  {
    key: 'Content-Security-Policy',
    value: contentSecurityPolicy,
  },
  {
    key: 'Referrer-Policy',
    value: 'strict-origin-when-cross-origin',
  },
  {
    key: 'X-Content-Type-Options',
    value: 'nosniff',
  },
  {
    key: 'X-Frame-Options',
    value: 'SAMEORIGIN',
  },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=()',
  },
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  async redirects() {
    // Legacy route kept alive after the rename to the English /my-campaigns.
    return [
      {
        source: '/minhas-campanhas',
        destination: '/my-campaigns',
        permanent: true,
      },
    ]
  },
  async headers() {
    return isProduction
      ? [
          {
            source: '/:path*',
            headers: securityHeaders,
          },
        ]
      : []
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placekitten.com',
        pathname: '**',
      },
      {
        protocol: 'https',
        hostname: 'ipfs.io',
        pathname: '/ipfs/**',
      },
      {
        protocol: 'https',
        hostname: 'cloudflare-ipfs.com',
        pathname: '/ipfs/**',
      },
      {
        protocol: 'https',
        hostname: 'dweb.link',
        pathname: '/ipfs/**',
      },
      {
        protocol: 'https',
        hostname: 'assets.objkt.media',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'assets.shadownet.objkt.media',
        pathname: '/**',
      },
    ],
  },
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
      };
      // Evita aviso "Unload event listeners are deprecated" (Beacon → broadcast-channel → unload)
      config.resolve.alias = {
        ...config.resolve.alias,
        unload: require('path').resolve(__dirname, 'src/lib/unload-stub.js'),
      };
    }
    return config;
  },
}

module.exports = nextConfig 