import { IsString, MinLength } from 'class-validator';

export class RenameGroupDto {
  @IsString()
  @MinLength(1)
  name: string;
}
