export interface User {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'MEMBER';
  createdAt: string;
}

export interface Space {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  allowSharing: boolean;
  ownerId: string;
  createdAt: string;
}

export interface CreateSpaceMember {
  userId: string;
  role: SpaceRole;
}

export type SpaceRole = 'ADMIN' | 'EDITOR' | 'VIEWER';

export interface Member {
  userId: string;
  name: string;
  email: string;
  role: SpaceRole;
  viaGroup?: string;
  viaGroupId?: string;
}

export interface Page {
  id: string;
  spaceId: string;
  parentId: string | null;
  title: string;
  icon: string | null;
  content: any;
  contentText: string | null;
  rank: number;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  deletedById: string | null;
}

export interface SearchHit {
  id: string;
  title: string;
  icon: string | null;
  spaceId: string;
  snippet: string;
}

export interface GlobalSearchHit {
  type: 'page' | 'space';
  id: string;
  title: string;
  icon: string | null;
  spaceId: string;
  snippet: string;
}

export interface ShareStatus {
  enabled: boolean;
  token: string | null;
  allowEditing: boolean;
}

export interface SharedPage {
  page: Page;
  allowEditing: boolean;
}

export interface Attachment {
  id: string;
  spaceId: string | null;
  filename: string;
  mimeType: string;
  size: number;
  url: string | null;
  createdAt: string;
}

// 全局用户组
export interface Group {
  id: string;
  name: string;
  memberCount: number;
  createdAt: string;
}

export interface GroupUser {
  userId: string;
  name: string;
  email: string;
}

export interface GroupSpace {
  spaceId: string;
  name: string;
  slug: string;
  role: SpaceRole;
}

// 反向视图：某用户所属的用户组，以及每个组为其授予的空间权限
export interface UserGroupSpace {
  spaceId: string;
  spaceName: string;
  role: SpaceRole;
}

export interface UserGroup {
  groupId: string;
  groupName: string;
  spaces: UserGroupSpace[];
}

// 全局管理员使用的用户/空间清单
export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'MEMBER';
  createdAt: string;
}
