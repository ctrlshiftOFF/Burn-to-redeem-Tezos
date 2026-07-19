const isProduction = process.env.NODE_ENV === 'production'

function getOrigin(url) {
  if (!url) return null
  try {
    return new URL(url).origin
  } catch {
    return null
  }
}

const connectSrcAllowed = new Set([
  "'self'",
  'https://data.objkt.com',
  'https://data.shadownet.objkt.com',
  'https://*.teztnets.com',
  'https://*.tezos.marigold.dev',
  'https://mainnet.api.tez.ie',
  'https://rpc.tzkt.io',
  'https://*.walletbeacon.io',
  'wss://*.walletbeacon.io',
  // Beacon Matrix P2P nodes (hostname depth varies — list common parents + wildcard roots)
  'https://*.papers.tech',
  'wss://*.papers.tech',
  'https://*.diamond.papers.tech',
  'wss://*.diamond.papers.tech',
  'https://*.sky.papers.tech',
  'wss://*.sky.papers.tech',
  'https://*.hope.papers.tech',
  'wss://*.hope.papers.tech',
  'https://*.hope-2.papers.tech',
  'wss://*.hope-2.papers.tech',
  'https://*.hope-3.papers.tech',
  'wss://*.hope-3.papers.tech',
  'https://*.hope-4.papers.tech',
  'wss://*.hope-4.papers.tech',
  'https://*.hope-5.papers.tech',
  'wss://*.hope-5.papers.tech',
  'https://*.beacon-server-1.papers.tech',
  'wss://*.beacon-server-1.papers.tech',
  'https://*.beacon-server-2.papers.tech',
  'wss://*.beacon-server-2.papers.tech',
  'https://*.beacon-server-3.papers.tech',
  'wss://*.beacon-server-3.papers.tech',
  'https://*.beacon-server-4.papers.tech',
  'wss://*.beacon-server-4.papers.tech',
  'https://*.walletconnect.com',
  'wss://*.walletconnect.com',
  'https://*.walletconnect.org',
  'wss://*.walletconnect.org',
])

const envConnectOrigins = [
  process.env.NEXT_PUBLIC_TEZOS_RPC_URL,
  process.env.TEZOS_RPC_URL,
  process.env.NEXT_PUBLIC_OBJKT_GRAPHQL_URL,
].map(getOrigin)

for (const origin of envConnectOrigins) {
  if (origin) connectSrcAllowed.add(origin)
}

const frameSrcAllowed = [
  "'self'",
  'https://verify.walletconnect.org',
  'https://*.walletconnect.com',
  'https://*.walletconnect.org',
]

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  `frame-src ${frameSrcAllowed.join(' ')}`,
  "form-action 'self'",
  // Next.js still emits inline bootstrapping scripts unless a nonce-based CSP is wired through middleware.
  // Keep eval blocked in production; allow only same-origin and inline scripts needed for hydration.
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src ${Array.from(connectSrcAllowed).join(' ')}`,
  "media-src 'self' https: blob: data:",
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
  // Taquito's HttpBackend does `require('node-fetch')` when it detects Node.
  // Next.js webpack bundling for App Router turns that into a non-function,
  // which surfaces as HttpRequestFailed / "fetch is not a function" (502 on
  // /api/campaigns/[id]/revenue and /api/admin/revenue). Keep these packages
  // external so Node resolves the real CommonJS modules at runtime.
  experimental: {
    serverComponentsExternalPackages: [
      '@taquito/taquito',
      '@taquito/http-utils',
      '@taquito/rpc',
      '@taquito/core',
      '@taquito/michel-codec',
      '@taquito/utils',
      '@taquito/local-forging',
      'node-fetch',
    ],
  },
  async redirects() {
    // Legacy route kept alive after the rename to the English /my-campaigns.
    return [
      {
        source: '/minhas-campanhas',
        destination: '/campaigns',
        permanent: true,
      },
      {
        source: '/my-campaigns',
        destination: '/campaigns',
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
      // Avoid "Unload event listeners are deprecated" warning (Beacon -> broadcast-channel -> unload)
      config.resolve.alias = {
        ...config.resolve.alias,
        unload: require('path').resolve(__dirname, 'src/lib/unload-stub.js'),
      };
    }
    return config;
  },
}

module.exports = nextConfig 