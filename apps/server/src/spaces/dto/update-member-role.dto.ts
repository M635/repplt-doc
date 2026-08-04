import { IsIn } from 'class-validator';

export class UpdateMemberRoleDto {
  @IsIn(['ADMIN', 'EDITOR', 'VIEWER'])
  role: 'ADMIN' | 'EDITOR' | 'VIEWER';
}
