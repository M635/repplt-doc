import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Page } from './page.entity';
import { PageFavorite } from './page-favorite.entity';
import { PagesService } from './pages.service';
import { PagesController } from './pages.controller';
import { SpacesModule } from '../spaces/spaces.module';

@Module({
  imports: [TypeOrmModule.forFeature([Page, PageFavorite]), SpacesModule],
  providers: [PagesService],
  controllers: [PagesController],
  exports: [PagesService],
})
export class PagesModule {}
