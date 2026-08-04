'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { useWorkspace } from '@/components/WorkspaceProvider';
import { useAuth } from '@/components/AuthProvider';
import CreateSpaceDialog from '@/components/CreateSpaceDialog';
import SpaceSettingsDialog from '@/components/SpaceSettingsDialog';
import DeleteSpaceDialog from '@/components/DeleteSpaceDialog';
import { api } from '@/lib/api';
import { Page, Space, Member } from '@/lib/types';
import { spaceLastActivity } from '@/lib/space-activity';

function avatarColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
  return `hsl(${h} 65% 55%)`;
}

type Tab = 'updated' | 'mine' | 'favs';

export default function SpacesPage() {
  const router = useRouter();
  const { spaces, spacesLoading, refreshSpaces, deleteSpace } = useWorkspace();
  const { user } = useAuth();
  const [allPages, setAllPages] = useState<Page[]>([]);
  const [membersBySpace, setMembersBySpace] = useState<
    Record<string, Member[]>
  >({});
  const [showCreate, setShowCreate] = useState(false);
  const [view, setView] = useState<'list' | 'grid'>('grid');
  const [tab, setTab] = useState<Tab>('updated');
  const [favSpaces, setFavSpaces] = useState<Space[]>([]);
  const [favIds, setFavIds] = useState<Set<string>>(new Set());
  const [favLoading, setFavLoading] = useState(false);
  const [settingsSpace, setSettingsSpace] = useState<Space | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Space | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuRect, setMenuRect] = useState<{ top: number; right: number } | null>(
    null,
  );
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    let cancelled = false;
    setAllPages([]);
    Promise.all(
      spaces.map((s) => api.listPages(s.id).catch(() => [] as Page[])),
    ).then((lists) => {
      if (!cancelled) setAllPages(lists.flat());
    });
    return () => {
      cancelled = true;
    };
  }, [spaces]);

  const loadFavorites = useCallback(async () => {
    setFavLoading(true);
    try {
      const list = await api.listFavoriteSpaces();
      setFavSpaces(list);
      setFavIds(new Set(list.map((s) => s.id)));
    } finally {
      setFavLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'favs') loadFavorites();
  }, [tab, loadFavorites]);

  const toggleFav = useCallback(async (spaceId: string) => {
    const isFav = favIds.has(spaceId);
    // 乐观更新
    setFavIds((prev) => {
      const next = new Set(prev);
      if (isFav) next.delete(spaceId);
      else next.add(spaceId);
      return next;
    });
    try {
      if (isFav) await api.removeSpaceFavorite(spaceId);
      else await api.addSpaceFavorite(spaceId);
      // 收藏页要随之刷新
      if (tab === 'favs') loadFavorites();
    } catch {
      // 回滚
      setFavIds((prev) => {
        const next = new Set(prev);
        if (isFav) next.add(spaceId);
        else next.delete(spaceId);
        return next;
      });
    }
  }, [favIds, tab, loadFavorites]);

  const pageCount = (spaceId: string) =>
    allPages.filter((p) => p.spaceId === spaceId).length;

  // 各空间的成员统计：可管理(ADMIN) / 可编辑(EDITOR) / 可查看(VIEWER)
  useEffect(() => {
    let cancelled = false;
    Promise.all(
      spaces.map((s) => api.listMembers(s.id).catch(() => [] as Member[])),
    ).then((lists) => {
      if (cancelled) return;
      const map: Record<string, Member[]> = {};
      spaces.forEach((s, i) => {
        map[s.id] = lists[i];
      });
      setMembersBySpace(map);
    });
    return () => {
      cancelled = true;
    };
  }, [spaces]);

  const memberStats = (spaceId: string) => {
    const ms = membersBySpace[spaceId];
    const loaded = Array.isArray(ms);
    let managers = 0;
    let editors = 0;
    let viewers = 0;
    for (const m of ms || []) {
      if (m.role === 'ADMIN') managers++;
      else if (m.role === 'EDITOR') editors++;
      else viewers++;
    }
    return {
      loaded,
      total: ms ? ms.length : 0,
      managers,
      editors,
      viewers,
    };
  };

  const visibleSpaces = useMemo<Space[]>(() => {
    if (tab === 'mine') {
      return spaces
        .filter((s) => user && s.ownerId === user.id)
        .sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
    }
    if (tab === 'favs') {
      return favSpaces;
    }
    // 最新更新：按空间内最新页面（创建/更新）时间倒序；无页面则用空间创建时间
    return [...spaces].sort(
      (a, b) => spaceLastActivity(b, allPages) - spaceLastActivity(a, allPages),
    );
  }, [tab, spaces, favSpaces, user, allPages]);

  const renderMenu = (s: Space) => (
    <>
      <button
        className="btn sc-menu-btn"
        title="更多操作"
        aria-label="更多操作"
        onClick={(e) => {
          e.stopPropagation();
          const r = e.currentTarget.getBoundingClientRect();
          setMenuRect({ top: r.bottom + 6, right: window.innerWidth - r.right });
          setOpenMenuId((prev) => (prev === s.id ? null : s.id));
        }}
      >
        ⚙️
      </button>
      {mounted && openMenuId === s.id && menuRect
        ? createPortal(
            <div
              className="menu-portal-overlay"
              onClick={(e) => {
                e.stopPropagation();
                setOpenMenuId(null);
              }}
            >
              <div
                className="space-menu-pop portal"
                style={{ top: menuRect.top, right: menuRect.right }}
                onClick={(e) => e.stopPropagation()}
              >
                <div
                  className="space-menu-item"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSettingsSpace(s);
                    setOpenMenuId(null);
                  }}
                >
                  <span className="smi-ico">⚙️</span>空间设置
                </div>
                <div
                  className="space-menu-item"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFav(s.id);
                    setOpenMenuId(null);
                  }}
                >
                  <span className="smi-ico">⭐</span>
                  {favIds.has(s.id) ? '取消收藏' : '收藏空间'}
                </div>
                <div
                  className="space-menu-item danger"
                  onClick={(e) => {
                    e.stopPropagation();
                    setDeleteTarget(s);
                    setOpenMenuId(null);
                  }}
                >
                  <span className="smi-ico">🗑️</span>删除空间
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );

  const renderCard = (s: Space) => {
    const ms = memberStats(s.id);
    return (
    <div
      key={s.id}
      className="sc-card compact"
      onClick={() => router.push(`/s/${s.id}`)}
    >
      {renderMenu(s)}
      <div className="sc-cover" style={{ background: avatarColor(s.name) }} />
      <span className="sc-badge">空间</span>
      <div className="sc-avatar" style={{ background: avatarColor(s.name) }}>
        {s.name.slice(0, 1).toUpperCase()}
      </div>
      <div className="sc-name">{s.name}</div>
      <div className="sc-meta">{pageCount(s.id)} 页</div>
      <div
        className="sc-members"
        title={
          ms.loaded
            ? `共 ${ms.total} 名成员：${ms.managers} 可管理 · ${ms.editors} 可编辑 · ${ms.viewers} 可查看`
            : '成员加载中…'
        }
      >
        {ms.loaded
          ? `👥 ${ms.total} · ${ms.managers} 管理 · ${ms.editors} 编辑`
          : '👥 成员…'}
      </div>
    </div>
    );
  };

  const renderRow = (s: Space) => (
    <div
      key={s.id}
      className="page-row space-row"
      onClick={() => router.push(`/s/${s.id}`)}
    >
      <span
        className="page-ico"
        style={{ background: avatarColor(s.name) }}
      >
        {s.name.slice(0, 1).toUpperCase()}
      </span>
      <span className="page-title">
        <span className="sc-tag">空间</span>
        {s.name}
      </span>
      <span
        className="page-date"
        title={
          memberStats(s.id).loaded
            ? `共 ${memberStats(s.id).total} 名成员：${memberStats(s.id).managers} 可管理 · ${memberStats(s.id).editors} 可编辑 · ${memberStats(s.id).viewers} 可查看`
            : '成员加载中…'
        }
      >
        {pageCount(s.id)} 页 ·{' '}
        {memberStats(s.id).loaded
          ? `👥 ${memberStats(s.id).total}（${memberStats(s.id).managers} 管 ${memberStats(s.id).editors} 编）`
          : '👥 成员…'}
      </span>
      {renderMenu(s)}
    </div>
  );

  return (
    <div className="page">
      <div className="page-header space-page-header">
        <div className="page-head-left">
          <h1 className="page-title">空间</h1>
          <div className="view-toggle">
            <button
              className={view === 'list' ? 'vt active' : 'vt'}
              onClick={() => setView('list')}
              title="按列表显示"
            >
              ☰ 列表
            </button>
            <button
              className={view === 'grid' ? 'vt active' : 'vt'}
              onClick={() => setView('grid')}
              title="按网格显示"
            >
              ▦ 网格
            </button>
          </div>
        </div>
        <div className="space-actions">
          <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
            ＋ 新建空间
          </button>
        </div>
      </div>

      <div className="space-tabs">
        <button
          className={tab === 'updated' ? 'stab active' : 'stab'}
          onClick={() => setTab('updated')}
        >
          最新更新
        </button>
        <button
          className={tab === 'mine' ? 'stab active' : 'stab'}
          onClick={() => setTab('mine')}
        >
          我的创建
        </button>
        <button
          className={tab === 'favs' ? 'stab active' : 'stab'}
          onClick={() => setTab('favs')}
        >
          收藏
        </button>
      </div>

      <section className="home-block">
        {spacesLoading || (tab === 'favs' && favLoading) ? (
          <div className="sub">加载中…</div>
        ) : visibleSpaces.length === 0 ? (
          <div className="page-empty">
            {tab === 'mine'
              ? '你还没有创建任何空间'
              : tab === 'favs'
              ? '你还没有收藏任何空间'
              : '你还没有加入任何空间'}
          </div>
        ) : view === 'grid' ? (
          <div className="space-carousel">{visibleSpaces.map(renderCard)}</div>
        ) : (
          <div className="page-table">{visibleSpaces.map(renderRow)}</div>
        )}
      </section>
      {showCreate && (
        <CreateSpaceDialog
          onClose={() => setShowCreate(false)}
          onCreated={(id) => {
            setShowCreate(false);
            router.push(`/s/${id}`);
          }}
        />
      )}
      {settingsSpace && (
        <SpaceSettingsDialog
          spaceId={settingsSpace.id}
          ownerId={settingsSpace.ownerId}
          currentName={settingsSpace.name}
          currentDescription={settingsSpace.description}
          currentAllowSharing={settingsSpace.allowSharing}
          onClose={() => setSettingsSpace(null)}
          onSaved={async () => {
            setSettingsSpace(null);
            await refreshSpaces();
          }}
        />
      )}
      {deleteTarget && (
        <DeleteSpaceDialog
          spaceId={deleteTarget.id}
          spaceName={deleteTarget.name}
          onClose={() => setDeleteTarget(null)}
          onDeleted={async () => {
            setDeleteTarget(null);
            await deleteSpace(deleteTarget.id);
            // 若当前在收藏页，被删空间也要从收藏列表移除
            if (tab === 'favs') loadFavorites();
          }}
        />
      )}
    </div>
  );
}
