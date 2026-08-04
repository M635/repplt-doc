import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client } from 'pg';
import { AppModule } from './app.module';

// 自建库自愈：本机偶发 repplt_doc 数据库被意外删除（容器/卷仍在），
// 导致服务端因 “database does not exist” 启动失败、页面 500。
// 这里在 TypeORM 连接前先连到 postgres 管理库，缺失则自动创建，
// 表结构由 TypeORM synchronize 自动重建，避免服务卡死需人工干预。
async function ensureDatabase() {
  const url = process.env.DATABASE_URL;
  if (!url) return;
  try {
    const adminUrl = url.replace(/\/[^/?]+(\?.*)?$/, '/postgres$1');
    const dbName = (url.match(/\/([^/?]+)(\?.*)?$/) || [])[1] || 'repplt_doc';
    const admin = new Client({ connectionString: adminUrl });
    await admin.connect();
    const res = await admin.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [dbName],
    );
    if (res.rowCount === 0) {
      await admin.query(`CREATE DATABASE "${dbName}"`);
      console.log(`✅ 已自动创建数据库: ${dbName}`);
    }
    await admin.end();
  } catch (e) {
    console.warn(
      '⚠️ 预检数据库失败（将交给 TypeORM 重试）:',
      (e as Error).message,
    );
  }
}

async function bootstrap() {
  await ensureDatabase();
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableCors({ origin: true, credentials: true });
  app.setGlobalPrefix('api');
  const config = app.get(ConfigService);
  const port = config.get<number>('PORT') || 4000;
  await app.listen(port);
  console.log(`🚀 Wiki API 已启动: http://localhost:${port}/api`);
}

bootstrap();
