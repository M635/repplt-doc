'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { Page } from '@/lib/types';
import { useWorkspace } from '@/components/WorkspaceProvider';
import Editor from '@/components/Editor';

export default function PageEditor() {
  const params = useParams<{ spaceId: string; pageId: string }>();
  const pageId = params.pageId;
  const { refreshPages, updatePage } = useWorkspace();
  const [page, setPage] = useState<Page | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .getPage(pageId)
      .then((p) => {
        if (alive) setPage(p);
      })
      .catch((e) => {
        if (alive) setError(e?.message || '页面加载失败');
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [pageId]);

  if (loading) {
    return <div className="empty-state">加载中…</div>;
  }
  if (error || !page) {
    return <div className="empty-state">{error || '页面不存在'}</div>;
  }

  return (
    <div>
      <Editor
        key={page.id}
        pageId={page.id}
        initialTitle={page.title}
        initialContent={page.content}
        initialIcon={page.icon}
        onIconChange={(ic) =>
          api.updatePage(pageId, { icon: ic }).then(() => refreshPages())
        }
        onTitleChange={(t) => {
          updatePage(pageId, { title: t });
          document.title = t ? `${t} · Wiki` : 'Wiki';
        }}
      />
    </div>
  );
}
