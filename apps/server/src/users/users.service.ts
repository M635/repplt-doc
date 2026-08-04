import {
  Injectable,
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import { User } from './user.entity';

export class PublicUser {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'MEMBER';
  createdAt: Date;
}

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {}

  async findByEmail(email: string): Promise<User | null> {
    return this.users.findOne({ where: { email } });
  }

  async countAll(): Promise<number> {
    return this.users.count();
  }

  async findById(id: string): Promise<User | null> {
    return this.users.findOne({ where: { id } });
  }

  async create(data: Partial<User>): Promise<User> {
    const existing = await this.findByEmail(data.email);
    if (existing) {
      throw new ConflictException('该邮箱已被注册');
    }
    const user = this.users.create(data);
    return this.users.save(user);
  }

  async findByIds(ids: string[]): Promise<User[]> {
    if (!ids.length) return [];
    return this.users.findByIds(ids);
  }

  async listAll(): Promise<PublicUser[]> {
    const all = await this.users.find({ order: { createdAt: 'DESC' } });
    return all.map((u) => this.toPublic(u));
  }

  // 供创建空间时搜索成员：任何登录用户可用，仅返回最小公开信息
  async search(query: string, limit = 20): Promise<PublicUser[]> {
    const q = (query || '').trim().toLowerCase();
    const all = await this.users.find({ order: { createdAt: 'DESC' } });
    const filtered = q
      ? all.filter(
          (u) =>
            u.name.toLowerCase().includes(q) ||
            u.email.toLowerCase().includes(q),
        )
      : all;
    return filtered.slice(0, limit).map((u) => this.toPublic(u));
  }

  toPublic(user: User): PublicUser {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      createdAt: user.createdAt,
    };
  }

  async requireById(id: string): Promise<User> {
    const user = await this.findById(id);
    if (!user) throw new NotFoundException('用户不存在');
    return user;
  }

  async updateMe(id: string, name: string): Promise<PublicUser> {
    const user = await this.requireById(id);
    user.name = name.trim();
    await this.users.save(user);
    return this.toPublic(user);
  }

  async updateRole(
    id: string,
    role: 'ADMIN' | 'MEMBER',
  ): Promise<PublicUser> {
    const user = await this.requireById(id);
    user.role = role;
    await this.users.save(user);
    return this.toPublic(user);
  }

  async changePassword(
    id: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<{ ok: boolean }> {
    const user = await this.requireById(id);
    const ok = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!ok) throw new UnauthorizedException('当前密码不正确');
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await this.users.save(user);
    return { ok: true };
  }
}
