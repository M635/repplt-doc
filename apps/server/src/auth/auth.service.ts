import {
  Injectable,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { UsersService } from '../users/users.service';
import { User } from '../users/user.entity';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { JwtPayload } from './strategies/jwt.strategy';

export interface AuthResult {
  token: string;
  user: ReturnType<UsersService['toPublic']>;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
  ) {}

  private generateToken(user: User): string {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };
    return this.jwt.sign(payload);
  }

  async register(dto: RegisterDto): Promise<AuthResult> {
    const existing = await this.users.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException('该邮箱已被注册');
    }
    const passwordHash = await bcrypt.hash(dto.password, 10);
    // 站点首个注册用户自动成为全局管理员，便于初始化用户组等全局管理能力
    const isFirstUser = (await this.users.countAll()) === 0;
    const user = await this.users.create({
      email: dto.email,
      name: dto.name,
      passwordHash,
      role: isFirstUser ? 'ADMIN' : 'MEMBER',
    });
    return { token: this.generateToken(user), user: this.users.toPublic(user) };
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const user = await this.validateUser(dto.email, dto.password);
    if (!user) {
      throw new UnauthorizedException('邮箱或密码错误');
    }
    return { token: this.generateToken(user), user: this.users.toPublic(user) };
  }

  async validateUser(
    email: string,
    password: string,
  ): Promise<User | null> {
    const user = await this.users.findByEmail(email);
    if (!user) return null;
    const ok = await bcrypt.compare(password, user.passwordHash);
    return ok ? user : null;
  }
}
