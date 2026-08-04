'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { AdminUser, UserGroup, SpaceRole } from '@/lib/types';
import { useAuth } from '@/components/AuthProvider';
import Avatar from '@/components/Avatar';

const ROLE_LABEL: Record<SpaceRole, string> = {
  ADMIN: '管理员',
  EDITOR: '可编辑',
  VIEWER: '只读',
};

export default function UsersPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [groups, setGroups] = useState<UserGroup[] | null>(null);
  const [loadingGroups, setLoadingGroups] = useState(false);

  const loadUsers = async () => {
    try {
      setUsers(await api.listAllUsers());
    } catch {
      /* 非管理员会被后端拒绝 */
    }
  };

  useEffect(() => {
    if (user?.role !== 'ADMIN') return;
    loadUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.role]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q),
    );
  }, [users, query]);

  const toggle = async (id: string) => {
    if (expandedId === id) {
      setExpandedId(null);
      setGroups(null);
      return;
    }
    setExpandedId(id);
    setGroups(null);
    setLoadingGroups(true);
    try {
      const data = await api.getUserGroups(id);
      setGroups(data);
    } finally {
      setLoadingGroups(false);
    }
  };

  const changeRole = async (id: string, role: 'ADMIN' | 'MEMBER') => {
    await api.updateUserRole(id, role);
    loadUsers();
  };

  if (user?.role !== 'ADMIN') {
    return (
      <div className="page">
        <div className="page-header">
          <h1 className="page-title">用户管理</h1>
        </div>
        <div className="list-empty">只有全局管理员可以访问用户管理。</div>
      </div>
    );
  }

  return (
    <div className="page">
      <button className="back-link" onClick={() => router.push('/settings')}>
        ← 返回设置
      </button>

      <div className="page-header">
        <div>
          <h1 className="page-title">用户管理</h1>
          <p className="page-desc">
            查看全部用户及其所属全局用户组。展开任一用户，可看到该用户经由用户组获得的空间权限。
          </p>
        </div>
      </div>

      <input
        className="input search-input"
        style={{ maxWidth: 360, marginBottom: 16 }}
        placeholder="🔍 搜索用户（姓名或邮箱）"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {filtered.length === 0 ? (
        <div className="list-empty">
          {query ? '没有匹配的用户' : '还没有用户'}
        </div>
      ) : (
        <div className="users-list">
          {filtered.map((u) => (
            <div key={u.id} className="user-card">
              <div
                className="user-card-head"
                onClick={() => toggle(u.id)}
                style={{ cursor: 'pointer' }}
              >
                <Avatar name={u.name} size={36} />
                <div className="user-info">
                  <div className="user-name">
                    {u.name}
                    {u.role === 'ADMIN' && (
                      <span className="role-badge role-admin">管理员</span>
                    )}
                  </div>
                  <div className="user-email">{u.email}</div>
                </div>
                <select
                  className="role-select"
                  value={u.role}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) =>
                    changeRole(u.id, e.target.value as 'ADMIN' | 'MEMBER')
                  }
                  title="设置角色"
                >
                  <option value="ADMIN">管理员</option>
                  <option value="MEMBER">成员</option>
                </select>
                <div className="user-expand">
                  {expandedId === u.id ? '▾' : '▸'}
                </div>
              </div>

              {expandedId === u.id && (
                <div className="user-groups">
                  {loadingGroups ? (
                    <div className="list-empty">加载中…</div>
                  ) : groups && groups.length === 0 ? (
                    <div className="list-empty">该用户不属于任何用户组</div>
                  ) : (
                    groups?.map((g) => (
                      <div key={g.groupId} className="ug-item">
                        <div className="ug-group-name">
                          🧑‍🤝‍🧑 {g.groupName}
                        </div>
                        <div className="ug-spaces">
                          {g.spaces.length === 0 ? (
                            <span className="ug-space-none">
                              未关联任何空间
                            </span>
                          ) : (
                            g.spaces.map((sp) => (
                              <span
                                key={sp.spaceId}
                                className={`role-badge role-${sp.role.toLowerCase()}`}
                                title={`${sp.spaceName}（${ROLE_LABEL[sp.role]}）`}
                              >
                                {sp.spaceName} · {ROLE_LABEL[sp.role]}
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
