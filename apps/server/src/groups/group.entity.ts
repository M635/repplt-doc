import {
  Entity,
  Column,
  CreateDateColumn,
  Unique,
} from 'typeorm';
import { UUIDEntity } from '../common/entities/uuid.entity';

// 全局用户组（站点级，由全局 ADMIN 管理）
@Entity('groups')
export class Group extends UUIDEntity {
  @Column({ unique: true })
  name: string;

  @CreateDateColumn()
  createdAt: Date;
}

// 用户与用户组的多对多关联
@Entity('group_users')
@Unique(['groupId', 'userId'])
export class GroupUser extends UUIDEntity {
  @Column({ type: 'uuid' })
  groupId: string;

  @Column({ type: 'uuid' })
  userId: string;

  @CreateDateColumn()
  createdAt: Date;
}

// 用户组与空间的绑定：该组所有成员以 groupRole 角色进入空间
@Entity('space_groups')
@Unique(['spaceId', 'groupId'])
export class SpaceGroup extends UUIDEntity {
  @Column({ type: 'uuid' })
  spaceId: string;

  @Column({ type: 'uuid' })
  groupId: string;

  @Column({ type: 'varchar', default: 'EDITOR' })
  role: 'ADMIN' | 'EDITOR' | 'VIEWER';

  @CreateDateColumn()
  createdAt: Date;
}
