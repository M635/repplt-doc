import {
  Entity,
  Column,
  CreateDateColumn,
  Unique,
} from 'typeorm';
import { UUIDEntity } from '../common/entities/uuid.entity';

@Entity('page_favorites')
@Unique(['userId', 'pageId'])
export class PageFavorite extends UUIDEntity {
  @Column()
  userId: string;

  @Column()
  pageId: string;

  @CreateDateColumn()
  createdAt: Date;
}
