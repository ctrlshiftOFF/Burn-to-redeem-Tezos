/** @type {import('next').NextConfig} */
const nextConfig = {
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