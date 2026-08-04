import {
  Controller,
  Post,
  Get,
  Param,
  Body,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { existsSync } from 'fs';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { AttachmentsService } from './attachments.service';

@Controller('attachments')
export class AttachmentsController {
  constructor(private readonly attachments: AttachmentsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }),
  )
  upload(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
    @Body('spaceId') spaceId?: string,
  ) {
    if (!file) throw new BadRequestException('未提供文件');
    return this.attachments.save(user, file, spaceId ?? null);
  }

  // 公开可读，便于分享页/图片直接渲染（MVP 简化；生产应加鉴权/签名）
  @Get(':id/file')
  async getFile(@Param('id') id: string, @Res() res: Response) {
    const att = await this.attachments.getFileMeta(id);
    const full = this.attachments.resolvePath(att.storageKey);
    if (!existsSync(full)) throw new NotFoundException('文件缺失');
    res.setHeader('Content-Type', att.mimeType);
    res.setHeader(
      'Content-Disposition',
      `inline; filename*=UTF-8''${encodeURIComponent(att.filename)}`,
    );
    return res.sendFile(full);
  }

  // 按 URL 抓取外部图片并转存（前端粘贴外链图片时调用）
  @Post('from-url')
  @UseGuards(JwtAuthGuard)
  async importFromUrl(
    @CurrentUser() user: AuthUser,
    @Body('url') url: string,
    @Body('spaceId') spaceId?: string,
  ) {
    if (!url) throw new BadRequestException('未提供图片地址');
    return this.attachments.importFromUrl(user, url, spaceId ?? null);
  }
}
