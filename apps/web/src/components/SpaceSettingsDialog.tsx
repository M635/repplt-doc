'use client';

import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { AdminUser, Member, SpaceRole } from '@/lib/types';
import Dropdown from './Dropdown';
import {
  spaceToMarkdown,
  spaceToJson,
  spaceToHtml,
  buildSpaceZip,
  downloadText,
  downloadBlob,
} from '@/lib/download';
import { importFileToSpace } from '@/lib/import-page';
import RehostToggle from './RehostToggle';

const ROLES: { value: SpaceRole; label: string }[] = [
  { value: 'ADMIN', label: '管理员' },
  { value: 'EDITOR', label: '可编辑' },
  { value: 'VIEWER', label: '只读' },
];

interface EditableMember {
  userId: string;
  name: string;
  email: string;
  role: SpaceRole;
}

export default function SpaceSettingsDialog({
  spaceId,
  ownerId,
  currentName,
  currentDescription,
  currentAllowSharing,
  onClose,
  onSaved,
}: {
  spaceId: string;
  ownerId: string;
  currentName: string;
  currentDescription: string | null;
  currentAllowSharing: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(currentName);
  const [description, setDescription] = useState(currentDescription || '');
  const [allowSharing, setAllowSharing] = useState(currentAllowSharing);

  const [members, setMembers] = useState<EditableMember[]>([]);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<AdminUser[]>([]);
  const [searching, setSearching] = useState(false);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);
  const [toast, setToast] = useState('');
  const showToast = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(''), 2000);
  };

  // 载入当前直接成员（来自用户组的成员在此为只读，不纳入可写列表）
  useEffect(() => {
    api
      .listMembers(spaceId)
      .then((list: Member[]) => {
        setMembers(
          list
            .filter((m) => !m.viaGroup)
            .map((m) => ({
              userId: m.userId,
              name: m.name,
              email: m.email,
              role: m.role,
            })),
        );
      })
      .catch(() => setMembers([]));
  }, [spaceId]);

  const onSearch = (q: string) => {
    setQuery(q);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    if (!q.trim()) {
      setResults([]);
      return;
    }
    setSearching(true);
    searchTimer.current = setTimeout(() => {
      api
        .searchUsers(q)
        .then(setResults)
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 250);
  };

  useEffect(() => {
    return () => {
      if (searchTimer.current) clearTimeout(searchTimer.current);
    };
  }, []);

  const addMember = (u: AdminUser) => {
    if (members.some((m) => m.userId === u.id)) {
      setQuery('');
      setResults([]);
      return;
    }
    setMembers((prev) => [
      ...prev,
      { userId: u.id, name: u.name, email: u.email, role: 'EDITOR' },
    ]);
    setQuery('');
    setResults([]);
  };

  const removeMember = (userId: string) =>
    setMembers((prev) => prev.filter((m) => m.userId !== userId));

  const setRole = (userId: string, role: SpaceRole) =>
    setMembers((prev) =>
      prev.map((m) => (m.userId === userId ? { ...m, role } : m)),
    );

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErr('空间名称不能为空');
      return;
    }
    setSaving(true);
    setErr('');
    try {
      await api.updateSpace(spaceId, {
        name: name.trim(),
        description: description.trim() || undefined,
        allowSharing,
        // 仅提交直接成员（含拥有者），用户组派生成员由用户组管理维护
        members: members.map((m) => ({ userId: m.userId, role: m.role })),
      });
      onSaved();
    } catch (e: any) {
      setErr(e?.message || '保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal create-space-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h3>空间设置</h3>
          <button className="modal-close" onClick={onClose} aria-label="关闭">
            ×
          </button>
        </div>
        <form onSubmit={onSave}>
          <label className="cs-label">空间名称</label>
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="空间名称"
            autoFocus
          />

          <label className="cs-label">项目描述</label>
          <textarea
            className="input"
            rows={3}
            value={description}
            placeholder="这个空间用来做什么？（可选）"
            onChange={(e) => setDescription(e.target.value)}
          />

          <label className="cs-label">配置成员</label>
          <div className="cs-member-search">
            <input
              className="input"
              value={query}
              placeholder="搜索用户名或邮箱添加成员"
              onChange={(e) => onSearch(e.target.value)}
            />
            {results.length > 0 && (
              <div className="cs-results">
                {results.map((u) => (
                  <div
                    key={u.id}
                    className="search-result"
                    onClick={() => addMember(u)}
                  >
                    <div className="title">{u.name}</div>
                    <div className="snippet">{u.email}</div>
                  </div>
                ))}
              </div>
            )}
            {searching && <div className="cs-hint">搜索中…</div>}
          </div>

          {members.length > 0 && (
            <div className="cs-member-list">
              {members.map((m) => {
                const isOwner = m.userId === ownerId;
                return (
                  <div key={m.userId} className="cs-member-row">
                    <div className="cs-member-info">
                      <div className="cs-member-name">
                        {m.name}
                        {isOwner && (
                          <span className="member-tag member-tag-me">拥有者</span>
                        )}
                      </div>
                      <div className="cs-member-email">{m.email}</div>
                    </div>
                    <select
                      className="input cs-role"
                      value={m.role}
                      disabled={isOwner}
                      onChange={(e) => setRole(m.userId, e.target.value as SpaceRole)}
                    >
                      {ROLES.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                    <button
                      className="cs-remove"
                      onClick={() => removeMember(m.userId)}
                      disabled={isOwner}
                      title={isOwner ? '拥有者不可移除' : '移除'}
                    >
                      ×
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <label className="cs-switch-row">
            <span>
              <strong>允许分享</strong>
              <span className="cs-switch-sub">
                关闭后，空间内页面将无法生成对外分享链接
              </span>
            </span>
            <input
              type="checkbox"
              className="cs-switch"
              checked={allowSharing}
              onChange={(e) => setAllowSharing(e.target.checked)}
            />
          </label>

          {err && <div className="form-error">{err}</div>}

          <label className="cs-label">导入 / 导出</label>
          <div className="cs-io-row">
            <Dropdown
              label="导出空间"
              title="导出整个空间"
              items={[
                {
                  label: '单文件 Markdown (.md)',
                  onClick: async () => {
                    try {
                      setBusy(true);
                      const pages = await api.listPages(spaceId);
                      const fname = (currentName || 'space').replace(/[\\/:*?"<>|]/g, '_');
                      downloadText(`${fname}.md`, await spaceToMarkdown({ name: currentName }, pages));
                      showToast('已导出 Markdown');
                    } catch {
                      showToast('导出失败');
                    } finally {
                      setBusy(false);
                    }
                  },
                },
                {
                  label: '单文件 HTML (.html)',
                  onClick: async () => {
                    try {
                      setBusy(true);
                      const pages = await api.listPages(spaceId);
                      const fname = (currentName || 'space').replace(/[\\/:*?"<>|]/g, '_');
                      downloadText(
                        `${fname}.html`,
                        await spaceToHtml({ name: currentName }, pages),
                        'text/html;charset=utf-8',
                      );
                      showToast('已导出 HTML');
                    } catch {
                      showToast('导出失败');
                    } finally {
                      setBusy(false);
                    }
                  },
                },
                {
                  label: '单文件 JSON (.json)',
                  onClick: async () => {
                    try {
                      setBusy(true);
                      const pages = await api.listPages(spaceId);
                      const fname = (currentName || 'space').replace(/[\\/:*?"<>|]/g, '_');
                      downloadText(
                        `${fname}.json`,
                        JSON.stringify(
                          await spaceToJson({ name: currentName, description: currentDescription }, pages),
                          null,
                          2,
                        ),
                        'application/json',
                      );
                      showToast('已导出 JSON');
                    } catch {
                      showToast('导出失败');
                    } finally {
                      setBusy(false);
                    }
                  },
                },
                {
                  label: 'ZIP（每页一个 .md）',
                  onClick: async () => {
                    try {
                      setBusy(true);
                      const pages = await api.listPages(spaceId);
                      const blob = await buildSpaceZip(
                        { name: currentName, description: currentDescription, slug: null },
                        pages,
                      );
                      const fname = (currentName || 'space').replace(/[\\/:*?"<>|]/g, '_');
                      downloadBlob(blob, `${fname}.zip`);
                      showToast('已导出 ZIP');
                    } catch {
                      showToast('导出失败');
                    } finally {
                      setBusy(false);
                    }
                  },
                },
              ]}
            />
            <RehostToggle className="rehost-toggle" />
            <button
              className="btn"
              onClick={() => importRef.current?.click()}
              disabled={busy}
            >
              导入
            </button>
            <input
              ref={importRef}
              type="file"
              accept=".md,.markdown,.json,.docx"
              style={{ display: 'none' }}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                try {
                  setBusy(true);
                  await importFileToSpace(spaceId, file);
                  showToast('导入成功');
                } catch {
                  showToast('导入失败');
                } finally {
                  setBusy(false);
                }
              }}
            />
          </div>

          {toast && <div className="form-error" style={{ color: 'var(--primary)' }}>{toast}</div>}

          <div className="modal-actions">
            <button className="btn" type="button" onClick={onClose}>
              取消
            </button>
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? '保存中…' : '保存'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
