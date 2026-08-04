import {
  Entity,
  Column,
  CreateDateColumn,
} from 'typeorm';
import { UUIDEntity } from '../common/entities/uuid.entity';

@Entity('spaces')
export class Space extends UUIDEntity {
  @Column()
  name: string;

  @Column({ unique: true })
  slug: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  // 安全管理：是否允许对空间内页面开启分享。false 时分享接口应拒绝
  @Column({ type: 'boolean', default: true })
  allowSharing: boolean;

  @Column()
  ownerId: string;

  @CreateDateColumn()
  createdAt: Date;
}
