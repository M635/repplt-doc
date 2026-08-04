import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Param,
  Body,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { GroupsService } from './groups.service';
import { CreateGroupDto } from './dto/create-group.dto';
import { RenameGroupDto } from './dto/rename-group.dto';
import { AddGroupUserDto } from './dto/add-group-user.dto';
import { AssignGroupSpaceDto } from './dto/assign-group-space.dto';

@Controller('groups')
@UseGuards(JwtAuthGuard)
export class GroupsController {
  constructor(private readonly groups: GroupsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.groups.listGroups();
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateGroupDto) {
    return this.groups.createGroup(user, dto.name);
  }

  @Patch(':id')
  rename(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RenameGroupDto,
  ) {
    return this.groups.renameGroup(user, id, dto.name);
  }

  @Delete(':id')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.groups.deleteGroup(user, id);
  }

  @Get(':id/users')
  users(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.groups.getGroupUsers(user, id);
  }

  @Post(':id/users')
  addUser(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddGroupUserDto,
  ) {
    return this.groups.addUserToGroup(user, id, dto.userId);
  }

  @Delete(':id/users/:userId')
  removeUser(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId') userId: string,
  ) {
    return this.groups.removeUserFromGroup(user, id, userId);
  }

  @Get(':id/spaces')
  spaces(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.groups.getGroupSpaces(user, id);
  }

  @Post(':id/spaces')
  assignSpace(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignGroupSpaceDto,
  ) {
    return this.groups.assignGroupToSpace(user, id, dto.spaceId, dto.role);
  }

  @Delete(':id/spaces/:spaceId')
  unassignSpace(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('spaceId') spaceId: string,
  ) {
    return this.groups.unassignGroupFromSpace(user, id, spaceId);
  }

  // 反向查询：某用户所属的全部用户组及其授予的空间权限（管理员可见）
  @Get('by-user/:userId')
  userGroups(
    @CurrentUser() user: AuthUser,
    @Param('userId') userId: string,
  ) {
    return this.groups.getGroupsForUser(user, userId);
  }
}

