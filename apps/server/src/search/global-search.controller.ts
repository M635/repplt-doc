import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { SearchService, GlobalSearchHit } from './search.service';

@Controller('search')
@UseGuards(JwtAuthGuard)
export class GlobalSearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get()
  globalSearch(
    @CurrentUser() user: AuthUser,
    @Query('q') q: string,
  ): Promise<GlobalSearchHit[]> {
    return this.searchService.globalSearch(user, q || '');
  }
}
