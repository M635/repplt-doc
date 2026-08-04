import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomBytes } from 'crypto';
import { Share } from './share.entity';
import { Page } from '../pages/page.entity';
import { Space } from '../spaces/space.entity';

export interface SharedPageView {
  page: Page;
  allowEditing: boolean;
}

@Injectable()
export class ShareService {
  constructor(
    @InjectRepository(Share)
    private readonly shares: Repository<Share>,
    @InjectRepository(Page)
    private readonly pages: Repository<Page>,
    @InjectRepository(Space)
    private readonly spaces: Repository<Space>,
  ) {}

  private newToken(): string {
    return randomBytes(24).toString('base64url');
  }

  // 校验页面所属空间是否允许分享；不允许时抛出 Forbidden
  private async assertSharingAllowed(pageId: string): Promise<void> {
    const page = await this.pages.findOne({ where: { id: pageId } });
    if (!page) throw new NotFoundException('页面不存在');
    const space = await this.spaces.findOne({ where: { id: page.spaceId } });
    if (space && space.allowSharing === false) {
      throw new ForbiddenException('该空间已关闭分享功能');
    }
  }

  async upsert(
    pageId: string,
    allowEditing: boolean,
  ): Promise<Share> {
    await this.assertSharingAllowed(pageId);
    let share = await this.shares.findOne({ where: { pageId } });
    if (share) {
      share.allowEditing = allowEditing;
      return this.shares.save(share);
    }
    share = this.shares.create({
      pageId,
      token: this.newToken(),
      allowEditing,
    });
    return this.shares.save(share);
  }

  async remove(pageId: string): Promise<{ ok: boolean }> {
    await this.shares.delete({ pageId });
    return { ok: true };
  }

  async getStatus(pageId: string): Promise<Share | null> {
    return this.shares.findOne({ where: { pageId } });
  }

  async getByToken(token: string): Promise<SharedPageView> {
    const share = await this.shares.findOne({ where: { token } });
    if (!share) throw new NotFoundException('分享链接无效或已撤销');
    const page = await this.pages.findOne({ where: { id: share.pageId } });
    if (!page) throw new NotFoundException('页面不存在');
    return { page, allowEditing: share.allowEditing };
  }
}
