import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { promises as fsp, existsSync } from 'fs';
import { extname, join } from 'path';
import { Attachment } from './attachment.entity';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { Express } from 'express';

const CT_EXT: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'image/svg+xml': '.svg',
  'image/bmp': '.bmp',
  'image/x-icon': '.ico',
};

// 简易 SSRF 防护：禁止抓取内网/本地地址
function isPrivateHost(host: string): boolean {
  const h = host.toLowerCase();
  if (h === 'localhost' || h === '0.0.0.0' || h === '::1' || h.endsWith('.localhost'))
    return true;
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (m) {
    const a = +m[1];
    const b = +m[2];
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  return false;
}

@Injectable()
export class AttachmentsService {
  private readonly uploadDir: string;

  constructor(
    @InjectRepository(Attachment)
    private readonly attachments: Repository<Attachment>,
  ) {
    this.uploadDir = process.env.UPLOAD_DIR || join(process.cwd(), 'uploads');
    if (!existsSync(this.uploadDir)) {
      fsp.mkdir(this.uploadDir, { recursive: true }).catch(() => undefined);
    }
  }

  async save(
    user: AuthUser,
    file: Express.Multer.File,
    spaceId: string | null,
  ): Promise<Attachment> {
    const id = randomUUID();
    const ext = extname(file.originalname) || '';
    const storageKey = `${id}${ext}`;
    const full = join(this.uploadDir, storageKey);
    await fsp.writeFile(full, file.buffer);

    const attachment = this.attachments.create({
      id,
      spaceId: spaceId ?? null,
      uploadedById: user.id,
      filename: file.originalname,
      storageKey,
      mimeType: file.mimetype,
      size: file.size,
      url: `/api/attachments/${id}/file`,
    });
    return this.attachments.save(attachment);
  }

  // 按 URL 抓取外部图片并落库（前端粘贴外链图片时调用，规避浏览器 CORS）
  async importFromUrl(
    user: AuthUser,
    url: string,
    spaceId: string | null,
  ): Promise<Attachment> {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      throw new BadRequestException('无效的图片地址');
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      throw new BadRequestException('仅支持 http/https 图片地址');
    }
    if (isPrivateHost(parsed.hostname)) {
      throw new BadRequestException('不支持抓取该地址');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    let res: any;
    try {
      res = await fetch(url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'repplt-image-import/1.0' },
      });
    } catch {
      clearTimeout(timer);
      throw new BadRequestException('抓取图片失败');
    }
    clearTimeout(timer);

    if (!res || !res.ok) throw new BadRequestException('图片地址返回错误');
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!contentType.startsWith('image/')) {
      throw new BadRequestException('目标不是图片');
    }
    const buf = Buffer.from(await res.arrayBuffer());
    const MAX = 10 * 1024 * 1024;
    if (buf.length > MAX) throw new BadRequestException('图片过大');

    const ext =
      CT_EXT[contentType.split(';')[0].trim()] ||
      extname(parsed.pathname) ||
      '.bin';
    const originalname = `remote-${Date.now()}${ext}`;
    const fakeFile = {
      buffer: buf,
      originalname,
      mimetype: contentType,
      size: buf.length,
    } as Express.Multer.File;
    return this.save(user, fakeFile, spaceId);
  }

  async getFileMeta(id: string): Promise<Attachment> {
    const att = await this.attachments.findOne({ where: { id } });
    if (!att) throw new NotFoundException('附件不存在');
    return att;
  }

  resolvePath(storageKey: string): string {
    return join(this.uploadDir, storageKey);
  }
}

