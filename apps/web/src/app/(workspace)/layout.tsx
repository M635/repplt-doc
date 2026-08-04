'use client';

import { useEffect, useState } from 'react';
import { useParams, usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { WorkspaceProvider, useWorkspace } from '@/components/WorkspaceProvider';
import Sidebar from '@/components/Sidebar';
import Topbar from '@/components/Topbar';
import { ReactNode } from 'react';

function Shell({ children }: { children: ReactNode }) {
  const params = useParams<{ spaceId?: string; pageId?: string }>();
  const pathname = usePathname() || '';
  const { selectSpace, clearSpace } = useWorkspace();
  const spaceId = params?.spaceId || null;
  const pageId = params?.pageId || null;

  useEffect(() => {
    if (spaceId) selectSpace(spaceId);
    else clearSpace();
  }, [spaceId, selectSpace, clearSpace]);

  const [navOpen, setNavOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (localStorage.getItem('sidebar-collapsed') === '1') setCollapsed(true);
  }, []);

  const toggleCollapse = () => {
    setCollapsed((c) => {
      const next = !c;
      try {
        localStorage.setItem('sidebar-collapsed', next ? '1' : '0');
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  return (
    <div className={`app-shell${collapsed ? ' sidebar-collapsed' : ''}`}>
      {navOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setNavOpen(false)}
        />
      )}
      <Sidebar
        open={navOpen}
        onClose={() => setNavOpen(false)}
        collapsed={collapsed}
        activeId={pageId}
      />
      <div className="main">
        <Topbar
          collapsed={collapsed}
          onToggleCollapse={toggleCollapse}
          onMenuClick={() => setNavOpen((o) => !o)}
        />
        <div className="content">{children}</div>
      </div>
    </div>
  );
}

export default function WorkspaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { token, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !token) router.replace('/login');
  }, [token, loading, router]);

  if (loading || !token) {
    return (
      <div className="auth-wrap">
        <div className="auth-card">
          <p className="sub">加载中…</p>
        </div>
      </div>
    );
  }

  return (
    <WorkspaceProvider>
      <Shell>{children}</Shell>
    </WorkspaceProvider>
  );
}
