'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import { api } from '@/lib/api';
import { SharedPage, Page } from '@/lib/types';

function ReadOnlyView({ page }: { page: Page }) {
  const editor = useEditor({
    extensions: [StarterKit, Link.configure({ openOnClick: true })],
    content: page.content || { type: 'doc', content: [] },
    editable: false,
  });

  return (
    <>
      <h1 className="page-title">
        {page.icon ? page.icon + ' ' : ''}
        {page.title || '未命名页面'}
      </h1>
      <EditorContent editor={editor} />
    </>
  );
}

export default function SharePage() {
  const params = useParams<{ token: string }>();
  const token = params.token;
  const [data, setData] = useState<SharedPage | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .getSharedPage(token)
      .then(setData)
      .catch((e) => setError(e?.message || '分享内容加载失败'));
  }, [token]);

  if (error) {
    return <div className="empty-state">{error}</div>;
  }
  if (!data) {
    return <div className="empty-state">加载中…</div>;
  }

  return (
    <div className="page">
      <ReadOnlyView page={data.page} />
      <div className="share-footer">通过 Wiki 分享链接查看</div>
    </div>
  );
}
