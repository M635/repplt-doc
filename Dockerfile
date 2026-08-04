# 单一镜像构建：在同一个容器内同时运行 web(Next.js) 与 server(NestJS)
# 两个服务由 supervisor 管理，对外仅暴露 3000（web）。
# 浏览器只访问 :3000，由 Next rewrites 把 /api 代理到同容器内的 localhost:4000。
# 数据库(postgres)保持独立，通过 DATABASE_URL 注入。

# ---------- Builder：构建 web 与 server 两个 workspace ----------
FROM node:20-alpine AS builder
WORKDIR /app
# 注意：必须先复制全部源码（含 apps/* 工作区目录），再 npm install，
# 否则 workspaces 在 install 时尚不存在，依赖不会被安装。
COPY . .
ENV BACKEND_URL=http://localhost:4000
RUN npm install --no-audit --no-fund --fetch-retries=8 --fetch-retry-mintimeout=10000 --fetch-retry-maxtimeout=120000
# 构建所有 workspace（server -> dist，web -> .next）
RUN npm run build

# ---------- Runner：单容器跑两个进程 ----------
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV BACKEND_URL=http://localhost:4000
RUN apk add --no-cache supervisor

# 运行时依赖（workspaces 提升到根 node_modules）
COPY --from=builder /app/node_modules ./node_modules
# server 构建产物
COPY --from=builder /app/apps/server/dist ./apps/server/dist
COPY --from=builder /app/apps/server/package.json ./apps/server/package.json
# web 构建产物
COPY --from=builder /app/apps/web/.next ./apps/web/.next
COPY --from=builder /app/apps/web/next.config.js ./apps/web/next.config.js
COPY --from=builder /app/apps/web/package.json ./apps/web/package.json
# 根 package.json（workspace 解析用）
COPY --from=builder /app/package.json ./package.json

COPY supervisord.conf /etc/supervisord.conf

VOLUME ["/app/uploads"]
EXPOSE 3000
CMD ["supervisord", "-c", "/etc/supervisord.conf"]
