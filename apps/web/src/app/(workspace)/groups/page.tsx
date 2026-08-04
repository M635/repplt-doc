'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import {
  Group,
  GroupUser,
  GroupSpace,
  AdminUser,
  SpaceRole,
} from '@/lib/types';
import { useAuth } from '@/components/AuthProvider';

const ROLE_LABEL: Record<SpaceRole, string> = {
  ADMIN: '管理员',
  EDITOR: '可编辑',
  VIEWER: '只读',
};

export default function GroupsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [groups, setGroups] = useState<Group[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [allUsers, setAllUsers] = useState<AdminUser[]>([]);
  const [allSpaces, setAllSpaces] = useState<{ id: string; name: string }[]>([]);

  const [groupUsers, setGroupUsers] = useState<GroupUser[]>([]);
  const [groupSpaces, setGroupSpaces] = useState<GroupSpace[]>([]);
  const [busy, setBusy] = useState(false);

  // 弹窗与搜索状态
  const [showCreate, setShowCreate] = useState(false);
  const [createName, setCreateName] = useState('');
  const [renameTarget, setRenameTarget] = useState<Group | null>(null);
  const [renameName, setRenameName] = useState('');
  const [groupQuery, setGroupQuery] = useState('');
  const [memberQuery, setMemberQuery] = useState('');
  const [spaceQuery, setSpaceQuery] = useState('');

  // 批量添加成员
  const [showAddUsers, setShowAddUsers] = useState(false);
  const [pickedUserIds, setPickedUserIds] = useState<Set<string>>(new Set());

  // 关联空间（受控）
  const [assignSpaceId, setAssignSpaceId] = useState('');
  const [assignRole, setAssignRole] = useState<SpaceRole>('EDITOR');

  const loadGroups = async () => {
    const list = await api.listGroups();
    setGroups(list);
  };

  const loadAux = async () => {
    try {
      setAllUsers(await api.listAllUsers());
    } catch {
      /* 非管理员会被后端拒绝 */
    }
    try {
      setAllSpaces(
        (await api.listAllSpaces()).map((s) => ({ id: s.id, name: s.name })),
      );
    } catch {
      /* ignore */
    }
  };

  const loadGroupDetail = async (id: string | null) => {
    setShowAddUsers(false);
    setPickedUserIds(new Set());
    setAssignSpaceId('');
    setMemberQuery('');
    setSpaceQuery('');
    if (!id) {
      setGroupUsers([]);
      setGroupSpaces([]);
      return;
    }
    setGroupUsers(await api.listGroupUsers(id));
    setGroupSpaces(await api.listGroupSpaces(id));
  };

  useEffect(() => {
    if (user?.role !== 'ADMIN') return;
    loadGroups();
    loadAux();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.role]);

  const toggle = async (id: string) => {
    if (expandedId === id) {
      setExpandedId(null);
      setGroupUsers([]);
      setGroupSpaces([]);
      return;
    }
    setExpandedId(id);
    await loadGroupDetail(id);
  };

  const expandedGroup = groups.find((g) => g.id === expandedId) || null;

  const filteredGroups = useMemo(() => {
    const q = groupQuery.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter((g) => g.name.toLowerCase().includes(q));
  }, [groups, groupQuery]);

  const filteredMembers = useMemo(() => {
    const q = memberQuery.trim().toLowerCase();
    if (!q) return groupUsers;
    return groupUsers.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q),
    );
  }, [groupUsers, memberQuery]);

  const availableUsers = useMemo(
    () => allUsers.filter((u) => !groupUsers.some((gu) => gu.userId === u.id)),
    [allUsers, groupUsers],
  );
  const availableSpaces = useMemo(
    () => allSpaces.filter((s) => !groupSpaces.some((gs) => gs.spaceId === s.id)),
    [allSpaces, groupSpaces],
  );

  const filteredAvailableSpaces = useMemo(() => {
    const q = spaceQuery.trim().toLowerCase();
    if (!q) return availableSpaces;
    return availableSpaces.filter((s) => s.name.toLowerCase().includes(q));
  }, [availableSpaces, spaceQuery]);

  // ---------- 用户组 CRUD ----------
  const onCreate = async () => {
    const name = createName.trim();
    if (!name) return;
    setBusy(true);
    try {
      await api.createGroup(name);
      setShowCreate(false);
      setCreateName('');
      await loadGroups();
    } finally {
      setBusy(false);
    }
  };

  const onRename = async () => {
    const name = renameName.trim();
    if (!name || !renameTarget) return;
    setBusy(true);
    try {
      await api.renameGroup(renameTarget.id, name);
      setRenameTarget(null);
      setRenameName('');
      await loadGroups();
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async (g: Group) => {
    if (!confirm(`确定删除用户组「${g.name}」？该组与空间的关联也会一并解除。`)) return;
    setBusy(true);
    try {
      await api.deleteGroup(g.id);
      if (expandedId === g.id) setExpandedId(null);
      await loadGroups();
    } finally {
      setBusy(false);
    }
  };

  // ---------- 成员管理 ----------
  const onRemoveUser = async (userId: string) => {
    if (!expandedId) return;
    if (!confirm('将该用户移出用户组？')) return;
    setBusy(true);
    try {
      await api.removeGroupUser(expandedId, userId);
      await loadGroupDetail(expandedId);
    } finally {
      setBusy(false);
    }
  };

  const togglePick = (userId: string) => {
    setPickedUserIds((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  };

  const onAddPicked = async () => {
    if (!expandedId || pickedUserIds.size === 0) return;
    setBusy(true);
    try {
      for (const uid of pickedUserIds) {
        await api.addGroupUser(expandedId, uid);
      }
      setPickedUserIds(new Set());
      setShowAddUsers(false);
      await loadGroupDetail(expandedId);
    } finally {
      setBusy(false);
    }
  };

  // ---------- 空间关联 ----------
  const onAssignSpace = async () => {
    if (!expandedId || !assignSpaceId) return;
    setBusy(true);
    try {
      await api.assignGroupSpace(expandedId, assignSpaceId, assignRole);
      setAssignSpaceId('');
      await loadGroupDetail(expandedId);
    } finally {
      setBusy(false);
    }
  };

  const onUnassignSpace = async (spaceId: string) => {
    if (!expandedId) return;
    if (!confirm('解除该用户组与此空间的关联？组内成员将失去对此空间的访问权限。')) return;
    setBusy(true);
    try {
      await api.unassignGroupSpace(expandedId, spaceId);
      await loadGroupDetail(expandedId);
    } finally {
      setBusy(false);
    }
  };

  if (user?.role !== 'ADMIN') {
    return (
      <div className="page">
        <div className="page-header">
          <h1 className="page-title">用户组管理</h1>
        </div>
        <div className="list-empty">只有全局管理员可以访问用户组管理。</div>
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
          <h1 className="page-title">用户组管理</h1>
          <p className="page-desc">
            全局用户组由管理员统一管理，可将整个组一次性关联到任意空间，组内成员自动获得对应角色。
          </p>
        </div>
        <div className="page-header-actions">
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            + 新建用户组
          </button>
        </div>
      </div>

      <input
        className="input search-input"
        style={{ maxWidth: 360, marginBottom: 16 }}
        placeholder="🔍 搜索用户组"
        value={groupQuery}
        onChange={(e) => setGroupQuery(e.target.value)}
      />

      {filteredGroups.length === 0 ? (
        <div className="list-empty">
          {groupQuery ? '没有匹配的用户组' : '还没有用户组'}
        </div>
      ) : (
        <div className="users-list">
          {filteredGroups.map((g) => (
            <div key={g.id} className="user-card">
              <div
                className="user-card-head"
                onClick={() => toggle(g.id)}
                style={{ cursor: 'pointer' }}
              >
                <span className="mgmt-ico">🧑‍🤝‍🧑</span>
                <div className="user-info">
                  <div className="user-name">{g.name}</div>
                  <div className="user-email">{g.memberCount} 位成员</div>
                </div>
                <div className="user-expand">
                  {expandedId === g.id ? '▾' : '▸'}
                </div>
              </div>

              {expandedId === g.id && expandedGroup && (
                <div className="user-groups">
                  <div className="mgmt-row-actions">
                    <button
                      className="btn btn-sm"
                      onClick={() => {
                        setRenameTarget(g);
                        setRenameName(g.name);
                      }}
                    >
                      重命名
                    </button>
                    <button
                      className="btn btn-danger btn-sm"
                      onClick={() => onDelete(g)}
                    >
                      删除
                    </button>
                  </div>

                  <section>
                    <h3 className="mgmt-section-title">组内成员</h3>
                    <input
                      className="input search-input"
                      placeholder="🔍 搜索成员（姓名或邮箱）"
                      value={memberQuery}
                      onChange={(e) => setMemberQuery(e.target.value)}
                    />
                    <div className="members-panel">
                      <div className="members-head">
                        <span>成员</span>
                        <span>操作</span>
                      </div>
                      {filteredMembers.length === 0 ? (
                        <div className="list-empty">
                          {memberQuery ? '没有匹配的成员' : '该用户组还没有成员'}
                        </div>
                      ) : (
                        filteredMembers.map((u) => (
                          <div key={u.userId} className="member-row">
                            <div className="member-user">
                              <div className="member-info">
                                <div className="member-name">{u.name}</div>
                                <div className="member-email">{u.email}</div>
                              </div>
                            </div>
                            <div className="member-actions">
                              <button
                                className="btn btn-danger btn-sm"
                                onClick={() => onRemoveUser(u.userId)}
                              >
                                移除
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {availableUsers.length > 0 && (
                      <div className="group-add-row">
                        {!showAddUsers ? (
                          <button
                            className="btn btn-primary btn-sm"
                            disabled={busy}
                            onClick={() => setShowAddUsers(true)}
                          >
                            + 添加成员
                          </button>
                        ) : (
                          <>
                            <div className="add-users-panel">
                              {availableUsers.map((u) => (
                                <label key={u.id} className="add-user-item">
                                  <input
                                    type="checkbox"
                                    checked={pickedUserIds.has(u.id)}
                                    onChange={() => togglePick(u.id)}
                                  />
                                  <span>
                                    {u.name}（{u.email}）
                                  </span>
                                </label>
                              ))}
                            </div>
                            <div className="group-add-row">
                              <button
                                className="btn btn-ghost btn-sm"
                                disabled={busy}
                                onClick={() => {
                                  setShowAddUsers(false);
                                  setPickedUserIds(new Set());
                                }}
                              >
                                取消
                              </button>
                              <button
                                className="btn btn-primary btn-sm"
                                disabled={busy || pickedUserIds.size === 0}
                                onClick={onAddPicked}
                              >
                                添加选中（{pickedUserIds.size}）
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </section>

                  <section>
                    <h3 className="mgmt-section-title">已关联空间</h3>
                    <div className="members-panel">
                      <div className="members-head">
                        <span>空间</span>
                        <span>角色</span>
                        <span>操作</span>
                      </div>
                      {groupSpaces.length === 0 ? (
                        <div className="list-empty">尚未关联到任何空间</div>
                      ) : (
                        groupSpaces.map((gs) => (
                          <div key={gs.spaceId} className="member-row">
                            <div className="member-user">
                              <div className="member-info">
                                <div className="member-name">{gs.name}</div>
                                <div className="member-email">{gs.slug}</div>
                              </div>
                            </div>
                            <div>
                              <span
                                className={`role-badge role-${gs.role.toLowerCase()}`}
                              >
                                {ROLE_LABEL[gs.role]}
                              </span>
                            </div>
                            <div className="member-actions">
                              <button
                                className="btn btn-danger btn-sm"
                                onClick={() => onUnassignSpace(gs.spaceId)}
                              >
                                解除
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {availableSpaces.length > 0 && (
                      <div className="group-add-row">
                        <input
                          className="input search-input"
                          style={{ flex: 1, minWidth: 140 }}
                          placeholder="🔍 搜索空间"
                          value={spaceQuery}
                          onChange={(e) => setSpaceQuery(e.target.value)}
                        />
                        <select
                          className="input"
                          value={assignSpaceId}
                          onChange={(e) => setAssignSpaceId(e.target.value)}
                        >
                          <option value="">选择要关联的空间…</option>
                          {filteredAvailableSpaces.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                        <select
                          className="input"
                          value={assignRole}
                          onChange={(e) =>
                            setAssignRole(e.target.value as SpaceRole)
                          }
                        >
                          <option value="ADMIN">管理员</option>
                          <option value="EDITOR">可编辑</option>
                          <option value="VIEWER">只读</option>
                        </select>
                        <button
                          className="btn btn-primary btn-sm"
                          disabled={busy || !assignSpaceId}
                          onClick={onAssignSpace}
                        >
                          关联
                        </button>
                      </div>
                    )}
                  </section>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* 新建用户组弹窗 */}
      {showCreate && (
        <div className="modal-overlay" onClick={() => setShowCreate(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>新建用户组</h3>
              <button
                className="modal-close"
                onClick={() => setShowCreate(false)}
                aria-label="关闭"
              >
                ×
              </button>
            </div>
            <p className="invite-hint">为新的全局用户组起一个名称。</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onCreate();
              }}
            >
              <input
                className="input"
                placeholder="如：研发团队"
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
                required
                autoFocus
              />
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setShowCreate(false)}
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={busy || !createName.trim()}
                >
                  创建
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 重命名用户组弹窗 */}
      {renameTarget && (
        <div
          className="modal-overlay"
          onClick={() => setRenameTarget(null)}
        >
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>重命名用户组</h3>
              <button
                className="modal-close"
                onClick={() => setRenameTarget(null)}
                aria-label="关闭"
              >
                ×
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onRename();
              }}
            >
              <input
                className="input"
                placeholder="用户组名称"
                value={renameName}
                onChange={(e) => setRenameName(e.target.value)}
                required
                autoFocus
              />
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setRenameTarget(null)}
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={busy || !renameName.trim()}
                >
                  保存
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
