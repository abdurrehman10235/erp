/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  swcMinify: true,
  transpilePackages: ['@erp/sdk', '@erp/ui'],
  experimental: {
    appDir: false, // Using pages router for stability
  },
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api',
  },
  images: {
    domains: ['localhost', 'api.erp.example.com'],
  },
};

module.exports = nextConfig;
