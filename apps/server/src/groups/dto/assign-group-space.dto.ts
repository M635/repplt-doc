import { IsString, IsIn } from 'class-validator';

export class AssignGroupSpaceDto {
  @IsString()
  spaceId: string;

  @IsIn(['ADMIN', 'EDITOR', 'VIEWER'])
  role: 'ADMIN' | 'EDITOR' | 'VIEWER';
}
