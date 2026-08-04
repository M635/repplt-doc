import {
  Entity,
  Column,
  CreateDateColumn,
  Unique,
} from 'typeorm';
import { UUIDEntity } from '../common/entities/uuid.entity';

@Entity('space_members')
@Unique(['spaceId', 'userId'])
export class SpaceMember extends UUIDEntity {
  @Column()
  spaceId: string;

  @Column()
  userId: string;

  @Column({ type: 'varchar', default: 'EDITOR' })
  role: 'ADMIN' | 'EDITOR' | 'VIEWER';

  @CreateDateColumn()
  createdAt: Date;
}
