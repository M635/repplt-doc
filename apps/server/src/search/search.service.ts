import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Page } from '../pages/page.entity';
import { SpacesService } from '../spaces/spaces.service';
import { AuthUser } from '../common/decorators/current-user.decorator';

export interface SearchHit {
  id: string;
  title: string;
  icon: string | null;
  spaceId: string;
  snippet: string;
}

export interface GlobalSearchHit {
  type: 'page' | 'space';
  id: string;
  title: string;
  icon: string | null;
  spaceId: string;
  snippet: string;
}

@Injectable()
export class SearchService {
  constructor(
    @InjectRepository(Page)
    private readonly pages: Repository<Page>,
    private readonly spaces: SpacesService,
  ) {}

  async search(
    spaceId: string,
    user: AuthUser,
    query: string,
  ): Promise<SearchHit[]> {
    await this.spaces.requireMember(spaceId, user.id);
    const q = query.trim();
    if (!q) return [];
    const rows = await this.pages
      .createQueryBuilder('p')
      .where('p.spaceId = :spaceId', { spaceId })
      .andWhere('(p.title ILIKE :q OR p.contentText ILIKE :q)', {
        q: `%${q}%`,
      })
      .orderBy('p.rank', 'ASC')
      .limit(20)
      .getMany();

    return rows.map((p) => ({
      id: p.id,
      title: p.title,
      icon: p.icon,
      spaceId: p.spaceId,
      snippet: this.makeSnippet(p.contentText, q),
    }));
  }

  async globalSearch(
    user: AuthUser,
    query: string,
  ): Promise<GlobalSearchHit[]> {
    const q = query.trim();
    if (!q) return [];
    const mySpaces = await this.spaces.findForUser(user.id);
    const spaceIds = mySpaces.map((s) => s.id);
    const lower = q.toLowerCase();
    const results: GlobalSearchHit[] = [];
    for (const s of mySpaces) {
      if (s.name.toLowerCase().includes(lower)) {
        results.push({
          type: 'space',
          id: s.id,
          title: s.name,
          icon: null,
          spaceId: s.id,
          snippet: '',
        });
      }
    }
    if (spaceIds.length) {
      const rows = await this.pages
        .createQueryBuilder('p')
        .where('p.spaceId IN (:...spaceIds)', { spaceIds })
        .andWhere('(p.title ILIKE :q OR p.contentText ILIKE :q)', {
          q: `%${q}%`,
        })
        .orderBy('p.rank', 'ASC')
        .limit(30)
        .getMany();
      for (const p of rows) {
        results.push({
          type: 'page',
          id: p.id,
          title: p.title,
          icon: p.icon,
          spaceId: p.spaceId,
          snippet: this.makeSnippet(p.contentText, q),
        });
      }
    }
    return results;
  }

  private makeSnippet(text: string | null, q: string): string {
    if (!text) return '';
    const idx = text.toLowerCase().indexOf(q.toLowerCase());
    if (idx < 0) return text.slice(0, 160);
    const start = Math.max(0, idx - 40);
    const end = Math.min(text.length, idx + q.length + 80);
    return (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
  }
}
