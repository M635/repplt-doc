'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useWorkspace } from './WorkspaceProvider';
import PageTree from './PageTree';
import CreateSpaceDialog from './CreateSpaceDialog';

export default function Sidebar({
  activeId,
  open,
  onClose,
  collapsed,
}: {
  activeId?: string | null;
  open?: boolean;
  onClose?: () => void;
  collapsed?: boolean;
}) {
  const router = useRouter();
  const {
    spaces,
    currentSpaceId,
    selectSpace,
    spacesLoading,
    pages,
    createPage,
  } = useWorkspace();
  const [showCreate, setShowCreate] = useState(false);
  const onSelectSpace = (id: string) => {
    selectSpace(id);
    router.push(`/s/${id}`);
  };

  const onNewSpace = () => setShowCreate(true);

  const onNewPage = async () => {
    if (!currentSpaceId) return;
    const page = await createPage(null);
    router.push(`/s/${currentSpaceId}/p/${page.id}`);
  };

  // 当前空间的页面（左侧栏树形展示，支持子页面）
  const currentSpaceName =
    spaces.find((s) => s.id === currentSpaceId)?.name || '空间';

  return (
    <aside className={`sidebar${open ? ' open' : ''}${collapsed ? ' collapsed' : ''}`}>
      <div className="sidebar-main">
        <div className="sidebar-header">
          <select
            className="input"
            style={{ width: 'auto', flex: 1, marginRight: 8 }}
            value={currentSpaceId ?? ''}
            onChange={(e) => onSelectSpace(e.target.value)}
            disabled={spacesLoading}
          >
            {!spaces.length && <option value="">（无空间）</option>}
            {spaces.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <button className="btn" title="新建空间" onClick={onNewSpace}>
            ＋
          </button>
        </div>

        <div className="sidebar-links">
          <div
            className="side-link"
            onClick={() => { router.push('/home'); onClose?.(); }}
          >
            <span className="side-ico">🏠</span>主页
          </div>

          <div
            className="side-link"
            onClick={() => { router.push('/spaces'); onClose?.(); }}
          >
            <span className="side-ico">📁</span>空间
          </div>

          <div
            className="side-link"
            onClick={() => { router.push('/settings'); onClose?.(); }}
          >
            <span className="side-ico">⚙️</span>设置
          </div>
        </div>

        {currentSpaceId && (
          <div className="sidebar-space">
            <div className="sidebar-space-head">
              <div className="sidebar-section-title">{currentSpaceName}</div>
              <div className="sidebar-space-quick">
                <span
                  className="side-quick"
                  title="新建页面"
                  onClick={() => onNewPage()}
                >
                  ＋
                </span>
                <div className="side-quick-menu">
                  <span className="side-quick" title="更多">⋯</span>
                  <div className="side-quick-pop">
                    <div
                      className="side-quick-item"
                      onClick={() => { router.push(`/s/${currentSpaceId}/members`); onClose?.(); }}
                    >
                      <span className="smi-ico">👥</span>成员
                    </div>
                    <div
                      className="side-quick-item"
                      onClick={() => { router.push(`/s/${currentSpaceId}/trash`); onClose?.(); }}
                    >
                      <span className="smi-ico">🗑️</span>回收站
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <PageTree spaceId={currentSpaceId} activeId={activeId ?? null} />
          </div>
        )}

      </div>
      {showCreate && (
        <CreateSpaceDialog
          onClose={() => setShowCreate(false)}
          onCreated={(id) => {
            setShowCreate(false);
            router.push(`/s/${id}`);
          }}
        />
      )}
    </aside>
  );
}
