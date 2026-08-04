import {
  Entity,
  Column,
  CreateDateColumn,
} from 'typeorm';
import { UUIDEntity } from '../common/entities/uuid.entity';

@Entity('users')
export class User extends UUIDEntity {
  @Column({ unique: true })
  email: string;

  @Column()
  name: string;

  @Column()
  passwordHash: string;

  @Column({ type: 'varchar', default: 'MEMBER' })
  role: 'ADMIN' | 'MEMBER';

  @CreateDateColumn()
  createdAt: Date;
}
