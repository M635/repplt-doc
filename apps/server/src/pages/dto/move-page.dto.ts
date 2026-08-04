import { IsOptional, IsString, IsNumber } from 'class-validator';

export class MovePageDto {
  @IsOptional()
  @IsString()
  parentId?: string | null;

  @IsOptional()
  @IsNumber()
  rank?: number;
}
