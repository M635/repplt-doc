import {
  Entity,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from 'typeorm';
import { UUIDEntity } from '../common/entities/uuid.entity';

@Entity('pages')
@Index(['spaceId', 'parentId'])
export class Page extends UUIDEntity {
  @Column()
  @Index()
  spaceId: string;

  @Column({ nullable: true })
  @Index()
  parentId: string | null;

  @Column({ default: '未命名页面' })
  title: string;

  @Column({ nullable: true })
  icon: string | null;

  @Column({ type: 'jsonb', nullable: true })
  content: any;

  @Column({ type: 'text', nullable: true })
  contentText: string | null;

  @Column({ type: 'float', default: 0 })
  rank: number;

  @Column()
  createdById: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  // 软删除：删除页面进入回收站，可恢复
  @DeleteDateColumn()
  deletedAt: Date | null;

  @Column({ nullable: true })
  deletedById: string | null;
}
