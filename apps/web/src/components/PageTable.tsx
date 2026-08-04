'use client';

import { useRouter } from 'next/navigation';
import type { Page, Space } from '@/lib/types';

function avatarColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
  return `hsl(${h} 65% 55%)`;
}

function fmtDate(s?: string): string {
  if (!s) return '';
  const d = new Date(s);
  const diff = Date.now() - d.getTime();
  const day = 86400000;
  if (diff < day && new Date().getDate() === d.getDate()) {
    return d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  }
  if (diff < 7 * day) {
    return `${Math.floor(diff / day)} 天前`;
  }
  return d.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

interface Props {
  pages: Page[];
  spaces?: Space[];
  showSpace?: boolean;
  dateKey?: 'updatedAt' | 'createdAt';
  emptyText?: string;
  favorites?: Set<string>;
  onToggleFavorite?: (id: string) => void;
  view?: 'list' | 'grid';
}

export default function PageTable({
  pages,
  spaces = [],
  showSpace = false,
  dateKey = 'updatedAt',
  emptyText = '暂无页面',
  favorites,
  onToggleFavorite,
  view = 'list',
}: Props) {
  const router = useRouter();
  const spaceName = (id: string) => spaces.find((s) => s.id === id)?.name || '';

  if (pages.length === 0) {
    return <div className="page-empty">{emptyText}</div>;
  }

  if (view === 'grid') {
    return (
      <div className="page-grid">
        {pages.map((p) => (
          <div
            key={p.id}
            className="page-card"
            onClick={() => router.push(`/s/${p.spaceId}/p/${p.id}`)}
          >
            <span className="page-ico">{p.icon ? p.icon : '📄'}</span>
            <span className="page-card-title">{p.title || '未命名页面'}</span>
            {onToggleFavorite && (
              <button
                className={
                  favorites?.has(p.id) ? 'star-btn starred' : 'star-btn'
                }
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite(p.id);
                }}
                aria-label="切换收藏"
              >
                {favorites?.has(p.id) ? '★' : '☆'}
              </button>
            )}
            <span className="page-date">{fmtDate(p[dateKey])}</span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="page-table">
      {pages.map((p) => (
        <div
          key={p.id}
          className="page-row"
          onClick={() => router.push(`/s/${p.spaceId}/p/${p.id}`)}
        >
          <span className="page-ico">{p.icon ? p.icon : '📄'}</span>
          <span className="page-title">{p.title || '未命名页面'}</span>
          {showSpace && (
            <span
              className="page-space-badge"
              style={{ background: avatarColor(spaceName(p.spaceId)) }}
            >
              {spaceName(p.spaceId)}
            </span>
          )}
          {onToggleFavorite && (
            <button
              className={
                favorites?.has(p.id) ? 'star-btn starred' : 'star-btn'
              }
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(p.id);
              }}
              aria-label="切换收藏"
            >
              {favorites?.has(p.id) ? '★' : '☆'}
            </button>
          )}
          <span className="page-date">{fmtDate(p[dateKey])}</span>
        </div>
      ))}
    </div>
  );
}
