'use client';

import { useMemo, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useWorkspace } from '@/components/WorkspaceProvider';
import { useAuth } from '@/components/AuthProvider';
import { useFavorites } from '@/lib/favorites';
import { api } from '@/lib/api';
import { Page } from '@/lib/types';
import PageTable from '@/components/PageTable';

function avatarColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
  return `hsl(${h} 65% 55%)`;
}

type Tab = 'recent' | 'mine' | 'favs';

export default function HomePage() {
  const router = useRouter();
  const { spaces, spacesLoading } = useWorkspace();
  const { user } = useAuth();
  const { favs, toggle } = useFavorites();
  const [tab, setTab] = useState<Tab>('recent');
  const [allPages, setAllPages] = useState<Page[]>([]);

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

  const recent = useMemo(
    () =>
      [...allPages].sort((a, b) =>
        (b.updatedAt || '').localeCompare(a.updatedAt || ''),
      ),
    [allPages],
  );

  const mine = useMemo(
    () =>
      allPages
        .filter((p) => p.createdById === user?.id)
        .sort((a, b) =>
          (b.createdAt || '').localeCompare(a.createdAt || ''),
        ),
    [allPages, user],
  );

  const favPages = useMemo(
    () => allPages.filter((p) => favs.has(p.id)),
    [allPages, favs],
  );

  return (
    <div className="page">
      <div className="home-prompt">
        <h1 className="page-title">
          欢迎回来，{user?.name || '用户'} 👋
        </h1>
        <p className="page-desc">选择一个空间开始协作，或使用右上角搜索查找页面与空间。</p>
      </div>

      <section className="home-block">
        <h2 className="section-title">你加入的空间</h2>
        <div className="space-carousel">
          {spacesLoading ? (
            <div className="sub">加载中…</div>
          ) : (
            <>
              {spaces.map((s) => (
              <div
                key={s.id}
                className="sc-card compact"
                onClick={() => router.push(`/s/${s.id}`)}
              >
                  <div
                    className="sc-cover"
                    style={{ background: avatarColor(s.name) }}
                  />
                  <div
                    className="sc-avatar"
                    style={{ background: avatarColor(s.name) }}
                  >
                    {s.name.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="sc-name">{s.name}</div>
                  <div className="sc-meta">
                    {allPages.filter((p) => p.spaceId === s.id).length} 页
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
        <div className="space-all-link">
          <button className="link-btn" onClick={() => router.push('/spaces')}>
            显示所有空间 →
          </button>
        </div>
      </section>

      <section className="home-block">
        <h2 className="section-title">页面</h2>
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
            spaces={spaces}
            showSpace
            favorites={favs}
            onToggleFavorite={toggle}
            emptyText="还没有页面"
          />
        )}
        {tab === 'mine' && (
          <PageTable
            pages={mine}
            spaces={spaces}
            showSpace
            dateKey="createdAt"
            favorites={favs}
            onToggleFavorite={toggle}
            emptyText="你还没有创建页面"
          />
        )}
        {tab === 'favs' && (
          <PageTable
            pages={favPages}
            spaces={spaces}
            showSpace
            favorites={favs}
            onToggleFavorite={toggle}
            emptyText="收藏的页面会显示在这里"
          />
        )}
      </section>
    </div>
  );
}
