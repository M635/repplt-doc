'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { Member, SpaceRole } from '@/lib/types';
import { useAuth } from '@/components/AuthProvider';
import Avatar from '@/components/Avatar';
import InviteMemberDialog from '@/components/InviteMemberDialog';

const ROLE_LABEL: Record<SpaceRole, string> = {
  ADMIN: '管理员',
  EDITOR: '可编辑',
  VIEWER: '只读',
};

export default function MembersPage() {
  const params = useParams<{ spaceId: string }>();
  const spaceId = params.spaceId;
  const router = useRouter();
  const { user } = useAuth();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [showInvite, setShowInvite] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setMembers(await api.listMembers(spaceId));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spaceId]);

  const myRole = members.find((m) => m.userId === user?.id)?.role;
  const canManage = myRole === 'ADMIN';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q),
    );
  }, [members, query]);

  const onRemove = async (userId: string) => {
    if (!confirm('确定将该成员移出空间？')) return;
    await api.removeMember(spaceId, userId);
    await load();
  };
  // 经由用户组加入的成员：从此用户组移除（影响该组关联的所有空间）
  const onRemoveFromGroup = async (m: Member) => {
    if (!m.viaGroupId) return;
    if (!confirm(`将 ${m.name} 从用户组「${m.viaGroup}」中移除？该用户在此组关联的所有空间中的访问权限都会被取消。`)) return;
    await api.removeGroupUser(m.viaGroupId, m.userId);
    await load();
  };

  const onChangeRole = async (userId: string, newRole: SpaceRole) => {
    await api.updateMemberRole(spaceId, userId, newRole);
    await load();
  };

  return (
    <div className="page">
      <button
        className="back-link"
        onClick={() => router.push(`/s/${spaceId}`)}
      >
        ← 返回空间
      </button>

      <div className="page-header">
        <div>
          <h1 className="page-title">空间成员</h1>
          <p className="page-desc">
            管理该空间的成员与权限。管理员可邀请/移除成员并调整角色；可编辑能增删改页面；只读仅能查看。
          </p>
        </div>
        <div className="page-header-actions">
          <span className="count-pill">{members.length} 位成员</span>
          {canManage && (
            <button
              className="btn btn-primary"
              onClick={() => setShowInvite(true)}
            >
              + 邀请成员
            </button>
          )}
        </div>
      </div>

      <div className="list-toolbar">
        <input
          className="input search-input"
          placeholder="🔍 搜索成员（姓名或邮箱）"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="members-panel">
        <div className="members-head">
          <span>成员</span>
          <span>角色</span>
          <span>操作</span>
        </div>
        {loading ? (
          <div className="list-empty">加载中…</div>
        ) : filtered.length === 0 ? (
          <div className="list-empty">
            {query ? '没有匹配的成员' : '还没有其他成员，邀请一个吧'}
          </div>
        ) : (
          filtered.map((m) => {
            const isDerived = Boolean(m.viaGroup);
            return (
            <div key={m.userId} className="member-row">
              <div className="member-user">
                <Avatar name={m.name} size={40} />
                <div className="member-info">
                  <div className="member-name">
                    {m.name}
                    {m.userId === user?.id && (
                      <span className="member-tag member-tag-me">我</span>
                    )}
                    {isDerived && (
                      <span className="member-tag member-tag-group">
                        来自用户组 {m.viaGroup}
                      </span>
                    )}
                  </div>
                  <div className="member-email">{m.email}</div>
                </div>
              </div>
              <div>
                {isDerived || !(canManage && m.userId !== user?.id) ? (
                  <span className={`role-badge role-${m.role.toLowerCase()}`}>
                    {ROLE_LABEL[m.role]}
                  </span>
                ) : (
                  <select
                    className="input member-role"
                    value={m.role}
                    onChange={(e) =>
                      onChangeRole(m.userId, e.target.value as SpaceRole)
                    }
                  >
                    <option value="ADMIN">管理员</option>
                    <option value="EDITOR">可编辑</option>
                    <option value="VIEWER">只读</option>
                  </select>
                )}
              </div>
              <div className="member-actions">
                {canManage && m.userId !== user?.id && isDerived && (
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => onRemoveFromGroup(m)}
                  >
                    从用户组移除
                  </button>
                )}
                {canManage && m.userId !== user?.id && !isDerived && (
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => onRemove(m.userId)}
                  >
                    移除
                  </button>
                )}
              </div>
            </div>
            );
          })
        )}
      </div>

      {showInvite && (
        <InviteMemberDialog
          spaceId={spaceId}
          onClose={() => setShowInvite(false)}
          onInvited={() => {
            setShowInvite(false);
            load();
          }}
        />
      )}
    </div>
  );
}
