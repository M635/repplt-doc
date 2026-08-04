import { IsString } from 'class-validator';

export class AddGroupUserDto {
  @IsString()
  userId: string;
}
