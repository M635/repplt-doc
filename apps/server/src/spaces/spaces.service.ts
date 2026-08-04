import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Space } from './space.entity';
import { SpaceMember } from './space-member.entity';
import { SpaceFavorite } from './space-favorite.entity';
import { Page } from '../pages/page.entity';
import { UsersService } from '../users/users.service';
import { GroupsService, SpaceRole } from '../groups/groups.service';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { CreateSpaceDto } from './dto/create-space.dto';
import { AddMemberDto } from './dto/add-member.dto';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';
import { UpdateSpaceDto } from './dto/update-space.dto';

export interface MemberView {
  userId: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'EDITOR' | 'VIEWER';
  // 若成员身份来自用户组，则标注来源组名与组 id；直接成员为 undefined
  viaGroup?: string;
  viaGroupId?: string;
}

@Injectable()
export class SpacesService {
  constructor(
    @InjectRepository(Space)
    private readonly spaces: Repository<Space>,
    @InjectRepository(SpaceMember)
    private readonly members: Repository<SpaceMember>,
    @InjectRepository(Page)
    private readonly pages: Repository<Page>,
    @InjectRepository(SpaceFavorite)
    private readonly spaceFavorites: Repository<SpaceFavorite>,
    private readonly users: UsersService,
    private readonly groups: GroupsService,
  ) {}

  private slugify(name: string): string {
    const base = name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9一-龥]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'space';
    return `${base}-${Math.random().toString(36).slice(2, 8)}`;
  }

  async create(user: AuthUser, dto: CreateSpaceDto): Promise<Space> {
    const allowSharing = dto.allowSharing === undefined ? true : dto.allowSharing;
    const space = this.spaces.create({
      name: dto.name,
      slug: this.slugify(dto.name),
      description: dto.description ?? null,
      allowSharing,
      ownerId: user.id,
    });
    const saved = await this.spaces.save(space);
    // 创建者自动成为空间管理员
    await this.members.save(
      this.members.create({
        spaceId: saved.id,
        userId: user.id,
        role: 'ADMIN',
      }),
    );
    // 创建时一并配置的其他直接成员（跳过创建者本人，避免唯一约束冲突）
    if (Array.isArray(dto.members)) {
      for (const m of dto.members) {
        if (m.userId === user.id) continue;
        const existing = await this.members.findOne({
          where: { spaceId: saved.id, userId: m.userId },
        });
        if (existing) continue;
        await this.members.save(
          this.members.create({
            spaceId: saved.id,
            userId: m.userId,
            role: m.role,
          }),
        );
      }
    }
    return saved;
  }

  async findForUser(userId: string): Promise<Space[]> {
    const myMembers = await this.members.find({ where: { userId } });
    const groupSpaceIds = await this.groups.getSpaceIdsForUser(userId);
    const ids = new Set<string>([
      ...myMembers.map((m) => m.spaceId),
      ...groupSpaceIds,
    ]);
    if (!ids.size) return [];
    return this.spaces.findByIds([...ids]);
  }

  async findOne(id: string): Promise<Space> {
    const space = await this.spaces.findOne({ where: { id } });
    if (!space) throw new NotFoundException('空间不存在');
    return space;
  }

  // 解析用户在某空间的有效角色：直接成员优先，否则取用户组派生出的最高角色
  async resolveSpaceRole(
    spaceId: string,
    userId: string,
  ): Promise<SpaceRole | null> {
    const direct = await this.members.findOne({ where: { spaceId, userId } });
    if (direct) return direct.role;
    return this.groups.getGroupDerivedRole(userId, spaceId);
  }

  async requireMember(spaceId: string, userId: string): Promise<void> {
    const role = await this.resolveSpaceRole(spaceId, userId);
    if (!role) throw new ForbiddenException('你不是该空间的成员');
  }

  async requireAdmin(spaceId: string, userId: string): Promise<void> {
    const role = await this.resolveSpaceRole(spaceId, userId);
    if (role !== 'ADMIN') {
      throw new ForbiddenException('需要空间管理员权限');
    }
  }

  async getMembers(spaceId: string): Promise<MemberView[]> {
    const rows = await this.members.find({ where: { spaceId } });
    const derived = await this.groups.getGroupMembersForSpace(spaceId);
    // 一次性加载“直接成员 + 用户组派生成员”的用户信息，避免派生成员显示为未知用户
    const allIds = Array.from(
      new Set([...rows.map((r) => r.userId), ...derived.map((d) => d.userId)]),
    );
    const users = await this.users.findByIds(allIds);
    const byId = new Map(users.map((u) => [u.id, u]));

    const direct = rows.map((r) => {
      const u = byId.get(r.userId);
      return {
        userId: r.userId,
        name: u?.name ?? '未知用户',
        email: u?.email ?? '',
        role: r.role,
      };
    });

    const directIds = new Set(direct.map((d) => d.userId));

    // 合并经由用户组派生的成员（同名用户来自多个组时取最高角色）
    const merged = new Map<string, MemberView>();
    for (const d of derived) {
      if (directIds.has(d.userId)) continue; // 直接成员优先，不重复
      const prev = merged.get(d.userId);
      if (!prev || this.roleRank(d.role) > this.roleRank(prev.role)) {
        const u = byId.get(d.userId);
        merged.set(d.userId, {
          userId: d.userId,
          name: u?.name ?? '未知用户',
          email: u?.email ?? '',
          role: d.role,
          viaGroup: d.groupName,
          viaGroupId: d.groupId,
        });
      }
    }

    return [...direct, ...merged.values()];
  }

  private roleRank(role: 'ADMIN' | 'EDITOR' | 'VIEWER'): number {
    return role === 'ADMIN' ? 3 : role === 'EDITOR' ? 2 : 1;
  }

  async addMember(
    spaceId: string,
    actor: AuthUser,
    email: string,
    role: 'ADMIN' | 'EDITOR' | 'VIEWER',
  ): Promise<MemberView> {
    await this.requireAdmin(spaceId, actor.id);
    const target = await this.users.findByEmail(email);
    if (!target) throw new NotFoundException('受邀用户不存在，请先注册');
    const existing = await this.members.findOne({
      where: { spaceId, userId: target.id },
    });
    if (existing) throw new ConflictException('该用户已是空间成员');
    const member = this.members.create({
      spaceId,
      userId: target.id,
      role,
    });
    await this.members.save(member);
    return {
      userId: target.id,
      name: target.name,
      email: target.email,
      role,
    };
  }

  async removeMember(
    spaceId: string,
    actor: AuthUser,
    userId: string,
  ): Promise<void> {
    await this.requireAdmin(spaceId, actor.id);
    // 仅删除“直接成员”记录；经由用户组获得的成员身份需到用户组管理中去解除
    await this.members.delete({ spaceId, userId });
  }

  async updateMemberRole(
    spaceId: string,
    actor: AuthUser,
    userId: string,
    role: 'ADMIN' | 'EDITOR' | 'VIEWER',
  ): Promise<MemberView> {
    await this.requireAdmin(spaceId, actor.id);
    const member = await this.members.findOne({ where: { spaceId, userId } });
    if (!member) throw new NotFoundException('该用户不是空间的直接成员');
    member.role = role;
    await this.members.save(member);
    const u = await this.users.findById(userId);
    return {
      userId,
      name: u?.name ?? '未知用户',
      email: u?.email ?? '',
      role,
    };
  }

  async rename(
    spaceId: string,
    actor: AuthUser,
    name: string,
  ): Promise<Space> {
    return this.update(spaceId, actor, { name });
  }

  async update(
    spaceId: string,
    actor: AuthUser,
    dto: UpdateSpaceDto,
  ): Promise<Space> {
    await this.requireAdmin(spaceId, actor.id);
    const space = await this.findOne(spaceId);
    if (typeof dto.name === 'string' && dto.name.trim()) {
      space.name = dto.name.trim();
    }
    if (typeof dto.description === 'string') {
      space.description = dto.description;
    }
    if (typeof dto.allowSharing === 'boolean') {
      space.allowSharing = dto.allowSharing;
    }
    await this.spaces.save(space);
    // 覆盖式更新成员（创建者本人始终保留 ADMIN，不被移除/降级）
    if (Array.isArray(dto.members)) {
      const keep = new Set<string>([space.ownerId]);
      const want = new Map<string, 'ADMIN' | 'EDITOR' | 'VIEWER'>();
      for (const m of dto.members) {
        if (keep.has(m.userId)) continue; // 创建者不可被改
        want.set(m.userId, m.role);
      }
      const current = await this.members.find({ where: { spaceId } });
      for (const member of current) {
        if (keep.has(member.userId)) continue;
        const role = want.get(member.userId);
        if (!role) {
          await this.members.delete({ spaceId, userId: member.userId });
        } else if (member.role !== role) {
          member.role = role;
          await this.members.save(member);
        }
        want.delete(member.userId);
      }
      for (const [userId, role] of want) {
        await this.members.save(
          this.members.create({ spaceId, userId, role }),
        );
      }
    }
    return space;
  }

  async remove(spaceId: string, actor: AuthUser): Promise<{ ok: boolean }> {
    await this.requireAdmin(spaceId, actor.id);
    // 先删页面、直接成员与空间-用户组绑定，再删空间本身
    await this.pages.delete({ spaceId });
    await this.members.delete({ spaceId });
    await this.groups.unassignAllForSpace(spaceId);
    await this.spaces.delete({ id: spaceId });
    return { ok: true };
  }

  // 全局管理员：列出全部空间
  async listAll(): Promise<Space[]> {
    return this.spaces.find({ order: { createdAt: 'DESC' } });
  }

  // 空间收藏：用户收藏自己有权访问的空间
  async addFavorite(
    user: AuthUser,
    spaceId: string,
  ): Promise<{ ok: boolean }> {
    await this.requireMember(spaceId, user.id);
    const existing = await this.spaceFavorites.findOne({
      where: { userId: user.id, spaceId },
    });
    if (!existing) {
      await this.spaceFavorites.save(
        this.spaceFavorites.create({ userId: user.id, spaceId }),
      );
    }
    return { ok: true };
  }

  async removeFavorite(
    user: AuthUser,
    spaceId: string,
  ): Promise<{ ok: boolean }> {
    await this.spaceFavorites.delete({ userId: user.id, spaceId });
    return { ok: true };
  }

  async isFavorite(userId: string, spaceId: string): Promise<boolean> {
    const row = await this.spaceFavorites.findOne({
      where: { userId, spaceId },
    });
    return !!row;
  }

  async getFavoriteSpaceIds(userId: string): Promise<string[]> {
    const rows = await this.spaceFavorites.find({ where: { userId } });
    return rows.map((r) => r.spaceId);
  }

  async getFavoriteSpaces(user: AuthUser): Promise<Space[]> {
    const rows = await this.spaceFavorites.find({
      where: { userId: user.id },
      order: { createdAt: 'DESC' },
    });
    if (!rows.length) return [];
    const spaces = await this.spaces.findByIds(rows.map((r) => r.spaceId));
    // 按收藏时间倒序排列返回结果
    const byId = new Map(spaces.map((s) => [s.id, s]));
    return rows
      .map((r) => byId.get(r.spaceId))
      .filter((s): s is Space => !!s);
  }
}
