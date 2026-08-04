import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Share } from './share.entity';
import { Page } from '../pages/page.entity';
import { Space } from '../spaces/space.entity';
import { ShareService } from './share.service';
import { ShareController } from './share.controller';
import { PagesModule } from '../pages/pages.module';

@Module({
  imports: [TypeOrmModule.forFeature([Share, Page, Space]), PagesModule],
  providers: [ShareService],
  controllers: [ShareController],
})
export class ShareModule {}
