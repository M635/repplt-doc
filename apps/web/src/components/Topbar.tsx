'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { useAuth } from './AuthProvider';
import { useWorkspace } from './WorkspaceProvider';
import SearchModal from './SearchModal';
import ShareDialog from './ShareDialog';
import UserMenu from './UserMenu';
import Dropdown from './Dropdown';
import { api } from '@/lib/api';
import {
  pageToMarkdown,
  pageToJson,
  pageToHtml,
  pageToWord,
  downloadText,
  downloadBlob,
} from '@/lib/download';
import { importFileToSpace } from '@/lib/import-page';
import RehostToggle from './RehostToggle';

export default function Topbar({
  onMenuClick,
  collapsed,
  onToggleCollapse,
}: {
  onMenuClick?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}) {
  const pathname = usePathname() || '';
  const router = useRouter();
  const { currentSpace, pages, outlineOpen, toggleOutline } = useWorkspace();
  const [showSearch, setShowSearch] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [toast, setToast] = useState('');
  const importRef = useRef<HTMLInputElement>(null);

  const spaceMatch = pathname.match(/^\/s\/([^/]+)/);
  const pageMatch = pathname.match(/^\/s\/[^/]+\/p\/([^/]+)/);
  const spaceId = spaceMatch?.[1] || null;
  const pageId = pageMatch?.[1] || null;
  const pageTitle = pageId
    ? pages.find((p) => p.id === pageId)?.title || ''
    : '';

  // 面包屑：空间 › 页面路径
  const breadcrumb: { id: string; title: string }[] = [];
  if (pageId) {
    const byId = new Map(pages.map((p) => [p.id, p]));
    let cur = byId.get(pageId);
    while (cur) {
      breadcrumb.unshift({ id: cur.id, title: cur.title || '未命名页面' });
      cur = cur.parentId ? byId.get(cur.parentId) : undefined;
    }
  }

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2000);
  };

  return (
    <>
      <div className="topbar">
        <button
          className="rail-hide-btn"
          title={collapsed ? '展开侧栏' : '隐藏侧栏'}
          aria-label={collapsed ? '展开侧栏' : '隐藏侧栏'}
          onClick={onToggleCollapse}
        >
          {collapsed ? '»' : '«'}
        </button>
        <div
          className="topbar-brand"
          title="repplt · 点击回到主页"
          onClick={() => router.push('/home')}
        >
          repplt
        </div>
        <button className="menu-btn" onClick={onMenuClick} aria-label="打开菜单">
          ☰
        </button>
        <div className="spacer" />
      <button className="btn" onClick={() => setShowSearch(true)}>
        <span className="btn-ico" aria-hidden="true">🔍</span>
        <span className="btn-label">搜索</span>
      </button>
      <div style={{ marginLeft: 8 }}>
        <UserMenu />
      </div>

      {showSearch && (
        <SearchModal onClose={() => setShowSearch(false)} />
      )}
      {toast && <div className="toast">{toast}</div>}
      </div>
      {pageId && (
      <div className="subbar">
        <div className="breadcrumb">
          <span
            className="crumb"
            onClick={() => spaceId && router.push(`/s/${spaceId}`)}
          >
            {currentSpace?.name || '主页'}
          </span>
          {breadcrumb.map((c) => (
            <span key={c.id} className="crumb-wrap">
              <span className="crumb-sep">›</span>
              <span
                className="crumb"
                onClick={() => spaceId && router.push(`/s/${spaceId}/p/${c.id}`)}
              >
                {c.title}
              </span>
            </span>
          ))}
        </div>
        <div className="subbar-actions">
          {pageId && (
            <button
              className={`head-action${outlineOpen ? ' active' : ''}`}
              title={outlineOpen ? '收起大纲' : '显示大纲'}
              onClick={toggleOutline}
            >
              ☰
            </button>
          )}
          {pageId && (
            <button
              className="head-action"
              title="分享"
              onClick={() => setShowShare(true)}
            >
              🔗
            </button>
          )}
          {pageId && (
            <Dropdown
              label="导出"
              title="导出当前页面"
              items={[
                {
                  label: '导出为 Markdown (.md)',
                  onClick: async () => {
                    try {
                      const p = await api.getPage(pageId);
                      const md = await pageToMarkdown(p.title, p.content);
                      const fname = (p.title || 'page').replace(/[\\/:*?"<>|]/g, '_');
                      downloadText(`${fname}.md`, md);
                      showToast('已导出 Markdown');
                    } catch {
                      showToast('导出失败');
                    }
                  },
                },
                {
                  label: '导出为 HTML (.html)',
                  onClick: async () => {
                    try {
                      const p = await api.getPage(pageId);
                      const html = await pageToHtml(p.title, p.content);
                      const fname = (p.title || 'page').replace(/[\\/:*?"<>|]/g, '_');
                      downloadText(`${fname}.html`, html, 'text/html;charset=utf-8');
                      showToast('已导出 HTML');
                    } catch {
                      showToast('导出失败');
                    }
                  },
                },
                {
                  label: '导出为 JSON (.json)',
              onClick: async () => {
                  try {
                    const p = await api.getPage(pageId);
                    const json = await pageToJson(p.title, p.content);
                    const fname = (p.title || 'page').replace(/[\\/:*?"<>|]/g, '_');
                    downloadText(
                      `${fname}.json`,
                      JSON.stringify(json, null, 2),
                      'application/json',
                    );
                    showToast('已导出 JSON');
                  } catch {
                    showToast('导出失败');
                  }
                },
              },
              {
                label: '导出为 Word (.docx)',
                onClick: async () => {
                  try {
                    showToast('正在生成 Word…');
                    const p = await api.getPage(pageId);
                    const blob = await pageToWord(p.title, p.content);
                    const fname = (p.title || 'page').replace(/[\\/:*?"<>|]/g, '_');
                    downloadBlob(blob, `${fname}.docx`);
                    showToast('已导出 Word');
                  } catch {
                    showToast('导出失败');
                  }
                },
                },
              ]}
            />
          )}
          {pageId && spaceId && (
            <>
              <RehostToggle className="rehost-toggle" />
              <button
                className="head-action"
                title="导入文件为新页面"
                onClick={() => importRef.current?.click()}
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
                    const newId = await importFileToSpace(spaceId, file);
                    showToast('导入成功');
                    if (newId) router.push(`/s/${spaceId}/p/${newId}`);
                  } catch {
                    showToast('导入失败');
                  }
                }}
              />
            </>
          )}
        </div>
      </div>
      )}
      {showShare && pageId && (
        <ShareDialog
          pageId={pageId}
          pageTitle={pageTitle}
          onClose={() => setShowShare(false)}
          onToast={showToast}
        />
      )}
    </>
  );
}
