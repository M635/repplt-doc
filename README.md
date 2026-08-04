# repplt-doc 协作 Wiki（MVP）

一个用于学习的轻量协作 Wiki（repplt-doc）：

- **前端**：Next.js 14（App Router）+ React 18 + Tiptap 富文本编辑器
- **后端**：NestJS 10 + TypeORM + PostgreSQL
- **能力**：多空间、层级页面树、所见即所得编辑器（自动保存）、用户登录与空间成员权限、全文搜索、公开分享链接

## 目录结构

```
repplt-doc/
├── apps/server   # NestJS 后端（端口 4000）
└── apps/web      # Next.js 前端（端口 3000）
```

## 方式一：Docker Compose（推荐用于自有环境）

```bash
cp .env.example .env          # 按需修改
docker compose up --build
```

打开 http://localhost:3000 即可。Postgres 会自动建库，后端 `synchronize:true` 会自动建表。

## 方式二：本地开发（本仓库已验证）

### 1. 准备 PostgreSQL

```bash
# 以非 root 用户启动一个本地实例（示例）
initdb -D /tmp/pgdata -U postgres --auth=trust
pg_ctl -D /tmp/pgdata -o "-p 5432" -l /tmp/pg.log start
createdb -U postgres repplt_doc
```

### 2. 安装依赖并启动

```bash
npm install

# 终端 A：后端
cp apps/server/.env.example apps/server/.env   # 或直接使用仓库内已有 .env
npm run dev:server

# 终端 B：前端
NEXT_PUBLIC_API_URL=http://localhost:4000 npm run dev:web
```

打开 http://localhost:3000，注册账号 → 新建空间 → 新建页面 → 编辑 → 搜索 → 分享。

## 主要接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| POST | `/api/auth/register` `/api/auth/login` | 注册 / 登录，返回 JWT |
| GET | `/api/users/me` | 当前用户 |
| POST/GET | `/api/spaces` | 创建 / 列出空间 |
| GET/POST | `/api/spaces/:id/members` | 成员列表 / 邀请成员 |
| GET/POST | `/api/spaces/:id/pages` | 列出 / 新建页面 |
| GET/PUT/DELETE | `/api/pages/:id` | 页面详情 / 更新 / 删除 |
| POST | `/api/pages/:id/move` | 移动页面（调整父级/排序） |
| GET | `/api/spaces/:id/search?q=` | 空间内全文搜索 |
| POST/GET/DELETE | `/api/pages/:id/share` | 生成 / 查看 / 撤销分享 |
| GET | `/api/share/:token` | 公开访问分享页面 |

## 说明与后续可扩展

当前为 MVP，未包含：实时协作（Yjs/WebSocket）、评论、附件上传、回收站、细粒度权限 UI、国际化、SSO 等。
