import {
  Entity,
  Column,
  CreateDateColumn,
  Unique,
} from 'typeorm';
import { UUIDEntity } from '../common/entities/uuid.entity';

@Entity('space_favorites')
@Unique(['userId', 'spaceId'])
export class SpaceFavorite extends UUIDEntity {
  @Column()
  userId: string;

  @Column()
  spaceId: string;

  @CreateDateColumn()
  createdAt: Date;
}
