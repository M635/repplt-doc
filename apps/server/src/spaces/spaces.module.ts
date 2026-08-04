import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Space } from './space.entity';
import { SpaceMember } from './space-member.entity';
import { SpaceFavorite } from './space-favorite.entity';
import { Page } from '../pages/page.entity';
import { SpacesService } from './spaces.service';
import { SpacesController } from './spaces.controller';
import { UsersModule } from '../users/users.module';
import { GroupsModule } from '../groups/groups.module';

@Module({
  imports: [TypeOrmModule.forFeature([Space, SpaceMember, SpaceFavorite, Page]), UsersModule, GroupsModule],
  providers: [SpacesService],
  controllers: [SpacesController],
  exports: [SpacesService],
})
export class SpacesModule {}
