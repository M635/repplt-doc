'use client';

import { useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useWorkspace } from '@/components/WorkspaceProvider';
import { useAuth } from '@/components/AuthProvider';
import { useFavorites } from '@/lib/favorites';
import PageTable from '@/components/PageTable';
import SpaceSettingsDialog from '@/components/SpaceSettingsDialog';
import DeleteSpaceDialog from '@/components/DeleteSpaceDialog';

type Tab = 'recent' | 'mine' | 'favs';

export default function SpaceHomePage() {
  const params = useParams<{ spaceId: string }>();
  const spaceId = params.spaceId;
  const router = useRouter();
  const { pages, currentSpace } = useWorkspace();
  const { user } = useAuth();
  const { favs, toggle } = useFavorites();
  const [tab, setTab] = useState<Tab>('recent');
  const [view, setView] = useState<'list' | 'grid'>('grid');

  const spacePages = useMemo(
    () => pages.filter((p) => p.spaceId === spaceId),
    [pages, spaceId],
  );

  const [showSettings, setShowSettings] = useState(false);
  const [showDelete, setShowDelete] = useState(false);

  const recent = useMemo(
    () =>
      [...spacePages].sort((a, b) =>
        (b.updatedAt || '').localeCompare(a.updatedAt || ''),
      ),
    [spacePages],
  );

  const mine = useMemo(
    () =>
      spacePages
        .filter((p) => p.createdById === user?.id)
        .sort((a, b) =>
          (b.createdAt || '').localeCompare(a.createdAt || ''),
        ),
    [spacePages, user],
  );

  const favPages = useMemo(
    () => spacePages.filter((p) => favs.has(p.id)),
    [spacePages, favs],
  );

  return (
    <div className="page">
      <div className="page-header space-page-header">
        <div className="page-head-left">
          <h1 className="page-title">{currentSpace?.name || '空间'}</h1>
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
          <div className="space-menu">
            <button className="btn" title="空间设置" aria-label="空间设置">
              ⚙️
            </button>
            <div className="space-menu-pop">
              <div
                className="space-menu-item"
                onClick={() => setShowSettings(true)}
              >
                <span className="smi-ico">⚙️</span>空间设置
              </div>
              <div
                className="space-menu-item"
                onClick={() => setShowDelete(true)}
              >
                <span className="smi-ico">🗑️</span>删除空间
              </div>
              <div
                className="space-menu-item"
                onClick={() => setTab('favs')}
              >
                <span className="smi-ico">⭐</span>空间收藏
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="home-tabs">
        <button
          className={tab === 'recent' ? 'htab active' : 'htab'}
          onClick={() => setTab('recent')}
        >
          🕒 最近更新
        </button>
        <button
          className={tab === 'mine' ? 'htab active' : 'htab'}
          onClick={() => setTab('mine')}
        >
          👤 我创建的
        </button>
        <button
          className={tab === 'favs' ? 'htab active' : 'htab'}
          onClick={() => setTab('favs')}
        >
          ⭐ 收藏
        </button>
      </div>

      {tab === 'recent' && (
        <PageTable
          pages={recent}
          view={view}
          favorites={favs}
          onToggleFavorite={toggle}
          emptyText="该空间还没有页面"
        />
      )}
      {tab === 'mine' && (
        <PageTable
          pages={mine}
          view={view}
          dateKey="createdAt"
          favorites={favs}
          onToggleFavorite={toggle}
          emptyText="你还没有创建页面"
        />
      )}
      {tab === 'favs' && (
        <PageTable
          pages={favPages}
          view={view}
          favorites={favs}
          onToggleFavorite={toggle}
          emptyText="收藏的页面会显示在这里"
        />
      )}

      {showSettings && (
        <SpaceSettingsDialog
          spaceId={spaceId}
          ownerId={currentSpace?.ownerId || ''}
          currentName={currentSpace?.name || ''}
          currentDescription={currentSpace?.description || null}
          currentAllowSharing={currentSpace?.allowSharing ?? true}
          onClose={() => setShowSettings(false)}
          onSaved={() => setShowSettings(false)}
        />
      )}
      {showDelete && (
        <DeleteSpaceDialog
          spaceId={spaceId}
          spaceName={currentSpace?.name || ''}
          onClose={() => setShowDelete(false)}
          onDeleted={() => router.replace('/home')}
        />
      )}
    </div>
  );
}
