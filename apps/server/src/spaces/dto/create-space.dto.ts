import { IsString, MinLength, IsOptional, IsBoolean, IsArray, IsIn } from 'class-validator';

export class CreateSpaceMemberDto {
  @IsString()
  userId: string;

  @IsString()
  @IsIn(['ADMIN', 'EDITOR', 'VIEWER'])
  role: 'ADMIN' | 'EDITOR' | 'VIEWER';
}

export class CreateSpaceDto {
  @IsString()
  @MinLength(1)
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  // 安全管理：是否允许分享，默认开启
  @IsOptional()
  @IsBoolean()
  allowSharing?: boolean;

  // 创建时直接配置的其他成员（创建者自动成为 ADMIN）
  @IsOptional()
  @IsArray()
  members?: CreateSpaceMemberDto[];
}
