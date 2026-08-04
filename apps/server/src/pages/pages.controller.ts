import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { PagesService } from './pages.service';
import { CreatePageDto } from './dto/create-page.dto';
import { UpdatePageDto } from './dto/update-page.dto';
import { MovePageDto } from './dto/move-page.dto';

@Controller()
@UseGuards(JwtAuthGuard)
export class PagesController {
  constructor(private readonly pages: PagesService) {}

  @Get('spaces/:spaceId/pages')
  list(
    @CurrentUser() user: AuthUser,
    @Param('spaceId', ParseUUIDPipe) spaceId: string,
  ) {
    return this.pages.findBySpace(spaceId, user);
  }

  @Post('spaces/:spaceId/pages')
  create(
    @CurrentUser() user: AuthUser,
    @Param('spaceId', ParseUUIDPipe) spaceId: string,
    @Body() dto: CreatePageDto,
  ) {
    return this.pages.create(user, spaceId, dto);
  }

  @Get('pages/favorites')
  listFavorites(@CurrentUser() user: AuthUser) {
    return this.pages.getFavoritePages(user);
  }

  @Get('pages/:id')
  get(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.pages.findOne(id, user);
  }

  @Put('pages/:id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePageDto,
  ) {
    return this.pages.update(user, id, dto);
  }

  @Post('pages/:id/move')
  move(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MovePageDto,
  ) {
    return this.pages.move(user, id, dto);
  }

  @Post('pages/:id/duplicate')
  duplicate(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.pages.duplicate(user, id);
  }

  @Delete('pages/:id')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.pages.remove(user, id);
  }

  @Get('spaces/:spaceId/trash')
  getTrash(
    @CurrentUser() user: AuthUser,
    @Param('spaceId', ParseUUIDPipe) spaceId: string,
  ) {
    return this.pages.getTrash(spaceId, user);
  }

  @Post('pages/:id/restore')
  restore(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.pages.restore(user, id);
  }

  @Delete('pages/:id/permanent')
  permanentRemove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.pages.permanentRemove(user, id);
  }

  @Post('pages/:id/favorite')
  addFavorite(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.pages.addFavorite(user, id);
  }

  @Delete('pages/:id/favorite')
  removeFavorite(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.pages.removeFavorite(user, id);
  }
}
