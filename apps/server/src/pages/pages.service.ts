import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In, Not, IsNull } from 'typeorm';
import { Page } from './page.entity';
import { PageFavorite } from './page-favorite.entity';
import { SpacesService } from '../spaces/spaces.service';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { CreatePageDto } from './dto/create-page.dto';
import { UpdatePageDto } from './dto/update-page.dto';
import { MovePageDto } from './dto/move-page.dto';

function extractText(node: any): string {
  if (!node || typeof node !== 'object') return '';
  let out = '';
  if (node.type === 'text' && typeof node.text === 'string') {
    out += node.text + ' ';
  }
  if (Array.isArray(node.content)) {
    for (const child of node.content) out += extractText(child);
  }
  return out;
}

@Injectable()
export class PagesService {
  constructor(
    @InjectRepository(Page)
    private readonly pages: Repository<Page>,
    @InjectRepository(PageFavorite)
    private readonly pageFavorites: Repository<PageFavorite>,
    private readonly spaces: SpacesService,
  ) {}

  async findBySpace(spaceId: string, user: AuthUser): Promise<Page[]> {
    await this.spaces.requireMember(spaceId, user.id);
    return this.pages.find({
      where: { spaceId },
      order: { rank: 'ASC' },
    });
  }

  // ===== 页面收藏 =====
  async addFavorite(
    user: AuthUser,
    pageId: string,
  ): Promise<{ ok: boolean }> {
    const page = await this.pages.findOne({ where: { id: pageId } });
    if (!page) throw new NotFoundException('页面不存在');
    await this.spaces.requireMember(page.spaceId, user.id);
    const existing = await this.pageFavorites.findOne({
      where: { userId: user.id, pageId },
    });
    if (!existing) {
      await this.pageFavorites.save(
        this.pageFavorites.create({ userId: user.id, pageId }),
      );
    }
    return { ok: true };
  }

  async removeFavorite(
    user: AuthUser,
    pageId: string,
  ): Promise<{ ok: boolean }> {
    // 移除收藏不强制要求仍为空间成员（被移出空间后也应能取消收藏）
    await this.pageFavorites.delete({ userId: user.id, pageId });
    return { ok: true };
  }

  async getFavoritePageIds(userId: string): Promise<string[]> {
    const rows = await this.pageFavorites.find({ where: { userId } });
    return rows.map((r) => r.pageId);
  }

  async getFavoritePages(user: AuthUser): Promise<Page[]> {
    const rows = await this.pageFavorites.find({
      where: { userId: user.id },
      order: { createdAt: 'DESC' },
    });
    if (!rows.length) return [];
    const pages = await this.pages.findByIds(rows.map((r) => r.pageId));
    const byId = new Map(pages.map((p) => [p.id, p]));
    // 按收藏时间倒序返回
    return rows
      .map((r) => byId.get(r.pageId))
      .filter((p): p is Page => !!p);
  }

  async create(
    user: AuthUser,
    spaceId: string,
    dto: CreatePageDto,
  ): Promise<Page> {
    await this.spaces.requireMember(spaceId, user.id);
    if (dto.parentId) {
      const parent = await this.pages.findOne({
        where: { id: dto.parentId, spaceId },
      });
      if (!parent) throw new NotFoundException('父页面不存在');
    }
    const max = await this.pages
      .createQueryBuilder('p')
      .select('MAX(p.rank)', 'max')
      .where('p.spaceId = :spaceId', { spaceId })
      .getRawOne();
    const rank = (max?.max ?? 0) + 1;
    const page = this.pages.create({
      spaceId,
      parentId: dto.parentId ?? null,
      title: dto.title || '未命名页面',
      icon: dto.icon ?? null,
      content: { type: 'doc', content: [] },
      contentText: '',
      rank,
      createdById: user.id,
    });
    return this.pages.save(page);
  }

  async findOne(id: string, user: AuthUser): Promise<Page> {
    const page = await this.pages.findOne({ where: { id } });
    if (!page) throw new NotFoundException('页面不存在');
    await this.spaces.requireMember(page.spaceId, user.id);
    return page;
  }

  // 含已软删除的页面（用于回收站内的恢复/彻底删除）
  private async findOneWithDeleted(
    id: string,
    user: AuthUser,
  ): Promise<Page> {
    const page = await this.pages.findOne({ where: { id }, withDeleted: true });
    if (!page) throw new NotFoundException('页面不存在');
    await this.spaces.requireMember(page.spaceId, user.id);
    return page;
  }

  async update(
    user: AuthUser,
    id: string,
    dto: UpdatePageDto,
  ): Promise<Page> {
    const page = await this.findOne(id, user);
    if (typeof dto.title === 'string') page.title = dto.title;
    if ('icon' in dto) page.icon = dto.icon ?? null;
    if ('content' in dto) {
      page.content = dto.content;
      page.contentText = extractText(dto.content).slice(0, 20000);
    }
    return this.pages.save(page);
  }

  private async collectDescendantIds(
    rootId: string,
    spaceId: string,
  ): Promise<string[]> {
    const all = await this.pages.find({
      where: { spaceId },
      select: ['id', 'parentId'],
      withDeleted: true,
    });
    const childrenOf = new Map<string | null, string[]>();
    for (const p of all) {
      const key = p.parentId ?? null;
      if (!childrenOf.has(key)) childrenOf.set(key, []);
      childrenOf.get(key)!.push(p.id);
    }
    const result: string[] = [];
    const stack = [rootId];
    while (stack.length) {
      const current = stack.pop()!;
      result.push(current);
      for (const child of childrenOf.get(current) ?? []) stack.push(child);
    }
    return result;
  }

  // 软删除：连同子页面一并移入回收站
  async remove(
    user: AuthUser,
    id: string,
  ): Promise<{ ok: boolean }> {
    const page = await this.findOne(id, user);
    const ids = await this.collectDescendantIds(page.id, page.spaceId);
    await this.pages.softDelete({ id: In(ids) });
    return { ok: true };
  }

  // 回收站列表（仅该空间、已软删除的页面）
  async getTrash(spaceId: string, user: AuthUser): Promise<Page[]> {
    await this.spaces.requireMember(spaceId, user.id);
    return this.pages.find({
      where: { spaceId, deletedAt: Not(IsNull()) },
      withDeleted: true,
      order: { deletedAt: 'DESC' },
    });
  }

  // 从回收站恢复：连同子页面一并恢复
  async restore(
    user: AuthUser,
    id: string,
  ): Promise<{ ok: boolean }> {
    const page = await this.findOneWithDeleted(id, user);
    const ids = await this.collectDescendantIds(page.id, page.spaceId);
    await this.pages.restore({ id: In(ids) });
    await this.pages.update({ id: In(ids) }, { deletedById: null });
    return { ok: true };
  }

  // 彻底删除：连同子页面一并物理删除，不可恢复
  async permanentRemove(
    user: AuthUser,
    id: string,
  ): Promise<{ ok: boolean }> {
    const page = await this.findOneWithDeleted(id, user);
    const ids = await this.collectDescendantIds(page.id, page.spaceId);
    await this.pages.delete({ id: In(ids) });
    return { ok: true };
  }

  // 复制页面：连同整棵子树深拷贝，副本挂到原父节点下、标题加“(副本)”
  async duplicate(user: AuthUser, id: string): Promise<Page> {
    const page = await this.findOne(id, user);
    const ids = await this.collectDescendantIds(page.id, page.spaceId);
    const subtree = await this.pages.find({
      where: { id: In(ids) },
      order: { rank: 'ASC' },
    });

    // 副本根节点放在原兄弟节点末尾
    const qb = this.pages
      .createQueryBuilder('p')
      .select('MAX(p.rank)', 'max')
      .where('p.spaceId = :sid', { sid: page.spaceId });
    if (page.parentId) {
      qb.andWhere('p.parentId = :pid', { pid: page.parentId });
    } else {
      qb.andWhere('p.parentId IS NULL');
    }
    const { max } = (await qb.getRawOne()) as { max: number | null };
    const rootRank = (max ?? 0) + 1;

    // 先生成全部新 id，再回填 parentId，避免父/子顺序问题
    const idMap = new Map<string, string>();
    const copies = subtree.map((p) => {
      const newId = randomUUID();
      idMap.set(p.id, newId);
      const isRoot = p.id === page.id;
      return this.pages.create({
        id: newId,
        spaceId: p.spaceId,
        parentId: null,
        title: isRoot ? `${page.title} (副本)` : p.title,
        icon: p.icon,
        content: p.content ? JSON.parse(JSON.stringify(p.content)) : p.content,
        contentText: p.contentText,
        rank: isRoot ? rootRank : p.rank,
        createdById: user.id,
      });
    });
    copies.forEach((c, i) => {
      const srcParent = subtree[i].parentId;
      c.parentId = srcParent ? idMap.get(srcParent) ?? null : null;
    });

    await this.pages.save(copies);
    return copies.find((c) => c.id === idMap.get(page.id))!;
  }

  async move(
    user: AuthUser,
    id: string,
    dto: MovePageDto,
  ): Promise<Page> {
    const page = await this.findOne(id, user);
    if (dto.parentId) {
      if (dto.parentId === id) {
        throw new ForbiddenException('不能将页面移动到自身下');
      }
      const parent = await this.pages.findOne({
        where: { id: dto.parentId, spaceId: page.spaceId },
      });
      if (!parent) throw new NotFoundException('目标父页面不存在');
      // Prevent moving a page into its own descendant subtree.
      const descendants = await this.collectDescendantIds(
        page.id,
        page.spaceId,
      );
      if (descendants.includes(dto.parentId)) {
        throw new ForbiddenException('不能移动到自己的子页面下');
      }
    }
    page.parentId = dto.parentId ?? null;
    if (typeof dto.rank === 'number') page.rank = dto.rank;
    return this.pages.save(page);
  }
}
