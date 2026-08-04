import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Page } from '../pages/page.entity';
import { SearchService } from './search.service';
import { SearchController } from './search.controller';
import { GlobalSearchController } from './global-search.controller';
import { SpacesModule } from '../spaces/spaces.module';

@Module({
  imports: [TypeOrmModule.forFeature([Page]), SpacesModule],
  providers: [SearchService],
  controllers: [SearchController, GlobalSearchController],
})
export class SearchModule {}
