import { IsString, MinLength, IsOptional, IsBoolean, IsArray, IsIn } from 'class-validator';

export class UpdateSpaceMemberDto {
  @IsString()
  @IsIn(['ADMIN', 'EDITOR', 'VIEWER'])
  role: 'ADMIN' | 'EDITOR' | 'VIEWER';
}

export class UpdateSpaceDto {
  // 所有字段均可选，以支持「部分更新」（例如仅切换允许分享开关）
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  allowSharing?: boolean;

  // 覆盖式更新成员列表（创建者/已存在的成员除外，由服务层处理）
  @IsOptional()
  @IsArray()
  members?: { userId: string; role: 'ADMIN' | 'EDITOR' | 'VIEWER' }[];
}
