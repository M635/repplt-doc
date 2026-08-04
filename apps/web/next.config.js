/** @type {import('next').NextConfig} */
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:4000';

const nextConfig = {
  reactStrictMode: false,
  // 浏览器只与页面同源通信，由 Next 服务端把 /api/* 代理到后端，
  // 避免前端写死后端地址导致跨网络/端口无法访问。
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${BACKEND_URL}/api/:path*`,
      },
    ];
  },
};

module.exports = nextConfig;
