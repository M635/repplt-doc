import {
  Injectable,
  ForbiddenException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Group } from './group.entity';
import { GroupUser } from './group.entity';
import { SpaceGroup } from './group.entity';
import { Space } from '../spaces/space.entity';
import { UsersService } from '../users/users.service';
import { AuthUser } from '../common/decorators/current-user.decorator';

export type SpaceRole = 'ADMIN' | 'EDITOR' | 'VIEWER';

const ROLE_RANK: Record<SpaceRole, number> = {
  VIEWER: 1,
  EDITOR: 2,
  ADMIN: 3,
};

export interface GroupView {
  id: string;
  name: string;
  memberCount: number;
  createdAt: Date;
}

export interface GroupUserView {
  userId: string;
  name: string;
  email: string;
}

export interface GroupSpaceView {
  spaceId: string;
  name: string;
  slug: string;
  role: SpaceRole;
}

export interface DerivedMember {
  userId: string;
  role: SpaceRole;
  groupName: string;
  groupId: string;
}

export interface UserGroupSpaceView {
  spaceId: string;
  spaceName: string;
  role: SpaceRole;
}

export interface UserGroupView {
  groupId: string;
  groupName: string;
  spaces: UserGroupSpaceView[];
}

@Injectable()
export class GroupsService {
  constructor(
    @InjectRepository(Group)
    private readonly groups: Repository<Group>,
    @InjectRepository(GroupUser)
    private readonly groupUsers: Repository<GroupUser>,
    @InjectRepository(SpaceGroup)
    private readonly spaceGroups: Repository<SpaceGroup>,
    @InjectRepository(Space)
    private readonly spaces: Repository<Space>,
    private readonly users: UsersService,
  ) {}

  private assertAdmin(user: AuthUser) {
    if (user.role !== 'ADMIN') {
      throw new ForbiddenException('需要全局管理员权限');
    }
  }

  private pickHigher(
    a: SpaceRole | null,
    b: SpaceRole | null,
  ): SpaceRole | null {
    if (!a) return b;
    if (!b) return a;
    return ROLE_RANK[a] >= ROLE_RANK[b] ? a : b;
  }

  private async requireGroup(id: string): Promise<Group> {
    const group = await this.groups.findOne({ where: { id } });
    if (!group) throw new NotFoundException('用户组不存在');
    return group;
  }

  // ---------- 用户组 CRUD ----------
  async listGroups(): Promise<GroupView[]> {
    const groups = await this.groups.find({ order: { createdAt: 'DESC' } });
    const counts = await this.groupUsers
      .createQueryBuilder('gu')
      .select('gu.groupId', 'groupId')
      .addSelect('COUNT(*)', 'count')
      .groupBy('gu.groupId')
      .getRawMany();
    const countMap = new Map(counts.map((c) => [c.groupId, Number(c.count)]));
    return groups.map((g) => ({
      id: g.id,
      name: g.name,
      memberCount: countMap.get(g.id) || 0,
      createdAt: g.createdAt,
    }));
  }

  async createGroup(user: AuthUser, name: string): Promise<Group> {
    this.assertAdmin(user);
    const exist = await this.groups.findOne({ where: { name } });
    if (exist) throw new ConflictException('同名用户组已存在');
    const group = this.groups.create({ name: name.trim() });
    return this.groups.save(group);
  }

  async renameGroup(user: AuthUser, id: string, name: string): Promise<Group> {
    this.assertAdmin(user);
    const group = await this.requireGroup(id);
    const exist = await this.groups.findOne({ where: { name } });
    if (exist && exist.id !== id) {
      throw new ConflictException('同名用户组已存在');
    }
    group.name = name.trim();
    return this.groups.save(group);
  }

  async deleteGroup(user: AuthUser, id: string): Promise<{ ok: boolean }> {
    this.assertAdmin(user);
    await this.requireGroup(id);
    await this.groupUsers.delete({ groupId: id });
    await this.spaceGroups.delete({ groupId: id });
    await this.groups.delete({ id });
    return { ok: true };
  }

  // ---------- 组内成员管理 ----------
  async getGroupUsers(user: AuthUser, groupId: string): Promise<GroupUserView[]> {
    this.assertAdmin(user);
    await this.requireGroup(groupId);
    const links = await this.groupUsers.find({ where: { groupId } });
    if (!links.length) return [];
    const users = await this.users.findByIds(links.map((l) => l.userId));
    const byId = new Map(users.map((u) => [u.id, u]));
    return links
      .map((l) => byId.get(l.userId))
      .filter((u): u is NonNullable<typeof u> => Boolean(u))
      .map((u) => ({ userId: u.id, name: u.name, email: u.email }));
  }

  async addUserToGroup(
    user: AuthUser,
    groupId: string,
    userId: string,
  ): Promise<{ ok: boolean }> {
    this.assertAdmin(user);
    await this.requireGroup(groupId);
    const target = await this.users.findById(userId);
    if (!target) throw new NotFoundException('用户不存在');
    const exist = await this.groupUsers.findOne({ where: { groupId, userId } });
    if (exist) throw new ConflictException('该用户已在用户组中');
    await this.groupUsers.save(this.groupUsers.create({ groupId, userId }));
    return { ok: true };
  }

  async removeUserFromGroup(
    user: AuthUser,
    groupId: string,
    userId: string,
  ): Promise<{ ok: boolean }> {
    this.assertAdmin(user);
    await this.requireGroup(groupId);
    await this.groupUsers.delete({ groupId, userId });
    return { ok: true };
  }

  // ---------- 用户组与空间的绑定 ----------
  async getGroupSpaces(
    user: AuthUser,
    groupId: string,
  ): Promise<GroupSpaceView[]> {
    this.assertAdmin(user);
    await this.requireGroup(groupId);
    const links = await this.spaceGroups.find({ where: { groupId } });
    if (!links.length) return [];
    const spaces = await this.spaces.findByIds(links.map((l) => l.spaceId));
    const byId = new Map(spaces.map((s) => [s.id, s]));
    return links
      .map((l) => {
        const s = byId.get(l.spaceId);
        if (!s) return null;
        return {
          spaceId: s.id,
          name: s.name,
          slug: s.slug,
          role: l.role,
        };
      })
      .filter((x): x is GroupSpaceView => Boolean(x));
  }

  async assignGroupToSpace(
    user: AuthUser,
    groupId: string,
    spaceId: string,
    role: SpaceRole,
  ): Promise<{ ok: boolean }> {
    this.assertAdmin(user);
    await this.requireGroup(groupId);
    const space = await this.spaces.findOne({ where: { id: spaceId } });
    if (!space) throw new NotFoundException('空间不存在');
    const exist = await this.spaceGroups.findOne({ where: { spaceId, groupId } });
    if (exist) {
      exist.role = role;
      await this.spaceGroups.save(exist);
    } else {
      await this.spaceGroups.save(
        this.spaceGroups.create({ spaceId, groupId, role }),
      );
    }
    return { ok: true };
  }

  async unassignGroupFromSpace(
    user: AuthUser,
    groupId: string,
    spaceId: string,
  ): Promise<{ ok: boolean }> {
    this.assertAdmin(user);
    await this.requireGroup(groupId);
    await this.spaceGroups.delete({ spaceId, groupId });
    return { ok: true };
  }

  // 删除某空间时，清理它所有的“空间-用户组”绑定
  async unassignAllForSpace(spaceId: string): Promise<void> {
    await this.spaceGroups.delete({ spaceId });
  }

  // 反向查询：某用户所属的全部用户组，以及每个组为其授予的空间权限
  async getGroupsForUser(
    user: AuthUser,
    userId: string,
  ): Promise<UserGroupView[]> {
    this.assertAdmin(user);
    const links = await this.groupUsers.find({ where: { userId } });
    if (!links.length) return [];
    const groupIds = links.map((l) => l.groupId);
    const groups = await this.groups.findByIds(groupIds);
    const groupById = new Map(groups.map((g) => [g.id, g]));
    const sgRows = await this.spaceGroups.find({
      where: groupIds.map((id) => ({ groupId: id })),
    });
    const spaceIds = Array.from(new Set(sgRows.map((r) => r.spaceId)));
    const spaces = spaceIds.length
      ? await this.spaces.findByIds(spaceIds)
      : [];
    const spaceById = new Map(spaces.map((sp) => [sp.id, sp]));
    const spacesByGroup = new Map<string, UserGroupSpaceView[]>();
    for (const r of sgRows) {
      const sp = spaceById.get(r.spaceId);
      const arr = spacesByGroup.get(r.groupId) || [];
      arr.push({
        spaceId: r.spaceId,
        spaceName: sp ? sp.name : '(已删除空间)',
        role: r.role,
      });
      spacesByGroup.set(r.groupId, arr);
    }
    return groupIds
      .map((gid) => {
        const g = groupById.get(gid);
        if (!g) return null;
        return {
          groupId: g.id,
          groupName: g.name,
          spaces: spacesByGroup.get(gid) || [],
        };
      })
      .filter((x): x is UserGroupView => Boolean(x));
  }

  // ---------- 供 SpacesService 集成的查询 ----------
  // 返回某用户在某空间经由用户组派生出的最高角色（若无则 null）
  async getGroupDerivedRole(
    userId: string,
    spaceId: string,
  ): Promise<SpaceRole | null> {
    const rows = await this.spaceGroups
      .createQueryBuilder('sg')
      .innerJoin(GroupUser, 'gu', 'gu.groupId = sg.groupId')
      .where('sg.spaceId = :spaceId', { spaceId })
      .andWhere('gu.userId = :userId', { userId })
      .select('sg.role', 'role')
      .getRawMany();
    let best: SpaceRole | null = null;
    for (const r of rows) {
      best = this.pickHigher(best, r.role as SpaceRole);
    }
    return best;
  }

  // 返回某用户经由用户组可访问的所有空间 id
  async getSpaceIdsForUser(userId: string): Promise<string[]> {
    const rows = await this.spaceGroups
      .createQueryBuilder('sg')
      .innerJoin(GroupUser, 'gu', 'gu.groupId = sg.groupId')
      .where('gu.userId = :userId', { userId })
      .select('DISTINCT sg.spaceId', 'spaceId')
      .getRawMany();
    return rows.map((r) => r.spaceId);
  }

  // 返回某空间内所有“经由用户组”派生的成员（可能同一用户来自多个组）
  async getGroupMembersForSpace(spaceId: string): Promise<DerivedMember[]> {
    const rows = await this.spaceGroups
      .createQueryBuilder('sg')
      .innerJoin(GroupUser, 'gu', 'gu.groupId = sg.groupId')
      .innerJoin(Group, 'g', 'g.id = sg.groupId')
      .where('sg.spaceId = :spaceId', { spaceId })
      .select('gu.userId', 'userId')
      .addSelect('sg.groupId', 'groupId')
      .addSelect('sg.role', 'role')
      .addSelect('g.name', 'groupName')
      .getRawMany();
    return rows.map((r) => ({
      userId: r.userId,
      groupId: r.groupId,
      role: r.role as SpaceRole,
      groupName: r.groupName,
    }));
  }
}
