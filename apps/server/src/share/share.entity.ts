import {
  Entity,
  Column,
  CreateDateColumn,
  Unique,
} from 'typeorm';
import { UUIDEntity } from '../common/entities/uuid.entity';

@Entity('shares')
@Unique(['pageId'])
export class Share extends UUIDEntity {
  @Column({ unique: true })
  pageId: string;

  @Column({ unique: true })
  token: string;

  @Column({ default: false })
  allowEditing: boolean;

  @CreateDateColumn()
  createdAt: Date;
}
