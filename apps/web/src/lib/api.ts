import {
  User,
  Space,
  Member,
  Page,
  SearchHit,
  GlobalSearchHit,
  ShareStatus,
  SharedPage,
  Attachment,
  Group,
  GroupUser,
  GroupSpace,
  AdminUser,
  UserGroup,
  CreateSpaceMember,
} from './types';

// 默认使用相对路径（同源），由 Next 的 rewrites 代理到后端；
// 仅在特殊部署下通过 NEXT_PUBLIC_API_URL 指定绝对地址。
export const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token =
    typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  const headers: Record<string, string> = {
    ...((options.headers as Record<string, string>) || {}),
  };
  // FormData 由浏览器自动设置 Content-Type（含 boundary），不要手动覆盖
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}/api${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `请求失败 (${res.status})`;
    try {
      const data = await res.json();
      if (data?.message) message = data.message;
    } catch {
      /* ignore */
    }
    throw new ApiError(message, res.status);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  // auth
  register: (email: string, name: string, password: string) =>
    request<{ token: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, name, password }),
    }),
  login: (email: string, password: string) =>
    request<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  me: () => request<User>('/users/me'),

  // meta（公开，无需登录）
  getVersion: () => request<{ version: string }>('/meta/version'),
  updateMe: (name: string) =>
    request<User>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ ok: boolean }>('/users/me/password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  // spaces
  listSpaces: () => request<Space[]>('/spaces'),
  createSpace: (data: {
    name: string;
    description?: string;
    allowSharing?: boolean;
    members?: CreateSpaceMember[];
  }) =>
    request<Space>('/spaces', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateSpace: (
    id: string,
    data: {
      name?: string;
      description?: string;
      allowSharing?: boolean;
      members?: CreateSpaceMember[];
    },
  ) =>
    request<Space>(`/spaces/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  renameSpace: (id: string, name: string) =>
    request<Space>(`/spaces/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ name }),
    }),
  deleteSpace: (id: string) =>
    request<{ ok: boolean }>(`/spaces/${id}`, { method: 'DELETE' }),
  listFavoriteSpaces: () => request<Space[]>('/spaces/favorites'),
  addSpaceFavorite: (id: string) =>
    request<{ ok: boolean }>(`/spaces/${id}/favorite`, { method: 'POST' }),
  removeSpaceFavorite: (id: string) =>
    request<{ ok: boolean }>(`/spaces/${id}/favorite`, { method: 'DELETE' }),
  listFavoritePages: () => request<Page[]>('/pages/favorites'),
  addPageFavorite: (id: string) =>
    request<{ ok: boolean }>(`/pages/${id}/favorite`, { method: 'POST' }),
  removePageFavorite: (id: string) =>
    request<{ ok: boolean }>(`/pages/${id}/favorite`, { method: 'DELETE' }),
  listMembers: (spaceId: string) =>
    request<Member[]>(`/spaces/${spaceId}/members`),
  addMember: (spaceId: string, email: string, role: Member['role']) =>
    request<Member>(`/spaces/${spaceId}/members`, {
      method: 'POST',
      body: JSON.stringify({ email, role }),
    }),
  removeMember: (spaceId: string, userId: string) =>
    request<{ ok: boolean }>(`/spaces/${spaceId}/members/${userId}`, {
      method: 'DELETE',
    }),
  updateMemberRole: (
    spaceId: string,
    userId: string,
    role: Member['role'],
  ) =>
    request<Member>(`/spaces/${spaceId}/members/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),

  // pages
  listPages: (spaceId: string) =>
    request<Page[]>(`/spaces/${spaceId}/pages`),
  createPage: (spaceId: string, parentId: string | null, title?: string) =>
    request<Page>(`/spaces/${spaceId}/pages`, {
      method: 'POST',
      body: JSON.stringify({ parentId, title }),
    }),
  getPage: (id: string) => request<Page>(`/pages/${id}`),
  updatePage: (
    id: string,
    data: { title?: string; content?: any; icon?: string | null },
  ) =>
    request<Page>(`/pages/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  movePage: (id: string, parentId: string | null, rank?: number) =>
    request<Page>(`/pages/${id}/move`, {
      method: 'POST',
      body: JSON.stringify({ parentId, rank }),
    }),
  duplicatePage: (id: string) =>
    request<Page>(`/pages/${id}/duplicate`, { method: 'POST' }),
  deletePage: (id: string) =>
    request<{ ok: boolean }>(`/pages/${id}`, { method: 'DELETE' }),
  // 回收站：listTrash 列出已软删除页面；restorePage 恢复；permanentDeletePage 彻底删除
  listTrash: (spaceId: string) =>
    request<Page[]>(`/spaces/${spaceId}/trash`),
  restorePage: (id: string) =>
    request<{ ok: boolean }>(`/pages/${id}/restore`, { method: 'POST' }),
  permanentDeletePage: (id: string) =>
    request<{ ok: boolean }>(`/pages/${id}/permanent`, { method: 'DELETE' }),

  // search
  search: (spaceId: string, q: string) =>
    request<SearchHit[]>(
      `/spaces/${spaceId}/search?q=${encodeURIComponent(q)}`,
    ),
  // global search across all my spaces + spaces by name
  globalSearch: (q: string) =>
    request<GlobalSearchHit[]>(`/search?q=${encodeURIComponent(q)}`),

  // share
  shareEnable: (pageId: string, allowEditing: boolean) =>
    request<{ token: string; allowEditing: boolean }>(`/pages/${pageId}/share`, {
      method: 'POST',
      body: JSON.stringify({ allowEditing }),
    }),
  shareStatus: (pageId: string) =>
    request<ShareStatus>(`/pages/${pageId}/share`),
  shareDisable: (pageId: string) =>
    request<{ ok: boolean }>(`/pages/${pageId}/share`, { method: 'DELETE' }),
  getSharedPage: (token: string) =>
    request<SharedPage>(`/share/${token}`),

  // 全局管理员：列出全部用户 / 全部空间
  listAllUsers: () => request<AdminUser[]>('/users'),
  searchUsers: (q: string) =>
    request<AdminUser[]>(`/users/search?q=${encodeURIComponent(q)}`),
  updateUserRole: (id: string, role: 'ADMIN' | 'MEMBER') =>
    request<AdminUser>(`/users/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  listAllSpaces: () => request<Space[]>('/spaces/all'),

  // 用户组管理（全局 ADMIN）
  listGroups: () => request<Group[]>('/groups'),
  createGroup: (name: string) =>
    request<Group>('/groups', {
      method: 'POST',
      body: JSON.stringify({ name }),
    }),
  renameGroup: (id: string, name: string) =>
    request<Group>(`/groups/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    }),
  deleteGroup: (id: string) =>
    request<{ ok: boolean }>(`/groups/${id}`, { method: 'DELETE' }),
  listGroupUsers: (id: string) =>
    request<GroupUser[]>(`/groups/${id}/users`),
  addGroupUser: (id: string, userId: string) =>
    request<{ ok: boolean }>(`/groups/${id}/users`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    }),
  removeGroupUser: (id: string, userId: string) =>
    request<{ ok: boolean }>(`/groups/${id}/users/${userId}`, {
      method: 'DELETE',
    }),
  listGroupSpaces: (id: string) =>
    request<GroupSpace[]>(`/groups/${id}/spaces`),
  assignGroupSpace: (id: string, spaceId: string, role: Member['role']) =>
    request<{ ok: boolean }>(`/groups/${id}/spaces`, {
      method: 'POST',
      body: JSON.stringify({ spaceId, role }),
    }),
  unassignGroupSpace: (id: string, spaceId: string) =>
    request<{ ok: boolean }>(`/groups/${id}/spaces/${spaceId}`, {
      method: 'DELETE',
    }),

  // 反向视图：某用户所属的全部用户组及其授予的空间权限（管理员）
  getUserGroups: (userId: string) =>
    request<UserGroup[]>(`/groups/by-user/${userId}`),

  // attachments
  uploadAttachment: (file: File, spaceId?: string | null) => {
    const fd = new FormData();
    fd.append('file', file);
    if (spaceId) fd.append('spaceId', spaceId);
    return request<Attachment>(`/attachments`, {
      method: 'POST',
      body: fd,
    });
  },
  importImageFromUrl: (url: string, spaceId?: string | null) =>
    request<Attachment>(`/attachments/from-url`, {
      method: 'POST',
      body: JSON.stringify({ url, spaceId: spaceId ?? null }),
    }),
};
