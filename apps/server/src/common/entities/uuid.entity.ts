import { PrimaryColumn, BeforeInsert } from 'typeorm';
import { randomUUID } from 'crypto';

export abstract class UUIDEntity {
  @PrimaryColumn('uuid')
  id: string;

  @BeforeInsert()
  generateId() {
    if (!this.id) {
      this.id = randomUUID();
    }
  }
}
