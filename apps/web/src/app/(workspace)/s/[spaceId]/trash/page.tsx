'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { Page } from '@/lib/types';

function fmt(ts: string | null): string {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleString('zh-CN');
  } catch {
    return ts;
  }
}

export default function TrashPage() {
  const params = useParams<{ spaceId: string }>();
  const spaceId = params.spaceId;
  const router = useRouter();
  const [items, setItems] = useState<Page[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      setItems(await api.listTrash(spaceId));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spaceId]);

  const onRestore = async (id: string) => {
    if (!confirm('确定恢复该页面及其子页面？')) return;
    setBusyId(id);
    try {
      await api.restorePage(id);
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const onPermanent = async (id: string) => {
    if (!confirm('彻底删除后将无法恢复，确定？')) return;
    setBusyId(id);
    try {
      await api.permanentDeletePage(id);
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const onEmptyAll = async () => {
    if (!items.length) return;
    if (!confirm('将彻底删除回收站中的全部页面，且不可恢复，确定？')) return;
    setLoading(true);
    try {
      await Promise.all(items.map((p) => api.permanentDeletePage(p.id)));
      await load();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      <button
        className="back-link"
        onClick={() => router.push(`/s/${spaceId}`)}
      >
        ← 返回空间
      </button>

      <div className="page-header">
        <div>
          <h1 className="page-title">回收站</h1>
          <p className="page-desc">
            删除的页面会暂存在这里，可随时恢复；彻底删除后不可恢复。
          </p>
        </div>
        {items.length > 0 && (
          <button className="btn btn-danger btn-sm" onClick={onEmptyAll}>
            清空回收站
          </button>
        )}
      </div>

      <div className="trash-panel">
        {loading ? (
          <div className="list-empty">加载中…</div>
        ) : items.length === 0 ? (
          <div className="list-empty">
            <div className="list-empty-ico">🗑️</div>
            回收站是空的
          </div>
        ) : (
          items.map((p) => (
            <div key={p.id} className="trash-row">
              <span className="trash-ico">{p.icon ? p.icon : '📄'}</span>
              <div className="trash-main">
                <div className="trash-title">{p.title || '未命名页面'}</div>
                <div className="trash-meta">
                  删除于 {fmt(p.deletedAt as string | null)}
                </div>
              </div>
              <div className="trash-actions">
                <button
                  className="btn btn-sm"
                  disabled={busyId === p.id}
                  onClick={() => onRestore(p.id)}
                >
                  恢复
                </button>
                <button
                  className="btn btn-danger btn-sm"
                  disabled={busyId === p.id}
                  onClick={() => onPermanent(p.id)}
                >
                  彻底删除
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
