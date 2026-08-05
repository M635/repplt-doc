/** @type {import('next').NextConfig} */
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:4000';

const nextConfig = {
  reactStrictMode: false,
  // html-to-docx 在浏览器侧把 HTML 转 docx，其依赖链里可能引用 fs/path，
  // 给客户端打包做空实现兜底，避免 SSR 构建报 “Module not found: fs”。
  webpack: (config) => {
    config.resolve = config.resolve || {};
    config.resolve.fallback = {
      ...(config.resolve.fallback || {}),
      fs: false,
      path: false,
      os: false,
      encoding: false,
    };
    return config;
  },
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
