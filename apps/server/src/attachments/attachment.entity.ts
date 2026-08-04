import { Entity, Column, CreateDateColumn } from 'typeorm';
import { UUIDEntity } from '../common/entities/uuid.entity';

@Entity('attachments')
export class Attachment extends UUIDEntity {
  @Column({ nullable: true })
  spaceId: string | null;

  @Column()
  uploadedById: string;

  @Column()
  filename: string;

  @Column()
  storageKey: string;

  @Column()
  mimeType: string;

  @Column({ type: 'bigint' })
  size: number;

  @Column({ type: 'text', nullable: true })
  url: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
