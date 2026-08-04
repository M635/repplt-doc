import {
  Controller,
  Post,
  Get,
  Delete,
  Param,
  Body,
  UseGuards,
  ParseUUIDPipe,
  NotFoundException,
} from '@nestjs/common';
import { IsOptional, IsBoolean } from 'class-validator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { ShareService } from './share.service';
import { PagesService } from '../pages/pages.service';

class ShareBody {
  @IsOptional()
  @IsBoolean()
  allowEditing?: boolean;
}

@Controller()
export class ShareController {
  constructor(
    private readonly share: ShareService,
    private readonly pages: PagesService,
  ) {}

  @UseGuards(JwtAuthGuard)
  @Post('pages/:id/share')
  async enable(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ShareBody,
  ) {
    await this.pages.findOne(id, user); // verifies membership
    const share = await this.share.upsert(id, !!body.allowEditing);
    return { token: share.token, allowEditing: share.allowEditing };
  }

  @UseGuards(JwtAuthGuard)
  @Get('pages/:id/share')
  async status(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.pages.findOne(id, user);
    const share = await this.share.getStatus(id);
    return {
      enabled: !!share,
      token: share?.token ?? null,
      allowEditing: share?.allowEditing ?? false,
    };
  }

  @UseGuards(JwtAuthGuard)
  @Delete('pages/:id/share')
  async disable(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.pages.findOne(id, user);
    return this.share.remove(id);
  }

  @Get('share/:token')
  async publicView(@Param('token') token: string) {
    const result = await this.share.getByToken(token);
    if (!result) throw new NotFoundException('分享链接无效或已撤销');
    return {
      page: result.page,
      allowEditing: result.allowEditing,
    };
  }
}
