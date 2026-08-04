'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { GlobalSearchHit } from '@/lib/types';

export default function SearchModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<GlobalSearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (!q.trim()) {
      setHits([]);
      return;
    }
    setLoading(true);
    timer.current = setTimeout(async () => {
      try {
        const results = await api.globalSearch(q.trim());
        setHits(results);
      } catch {
        setHits([]);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [q]);

  const go = (h: GlobalSearchHit) => {
    if (h.type === 'space') {
      router.push(`/s/${h.id}`);
    } else {
      router.push(`/s/${h.spaceId}/p/${h.id}`);
    }
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <input
          ref={inputRef}
          className="input"
          placeholder="搜索页面和空间…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onClose();
          }}
        />
        <div style={{ marginTop: 12, maxHeight: 360, overflowY: 'auto' }}>
          {loading && (
            <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
              搜索中…
            </div>
          )}
          {!loading && q && hits.length === 0 && (
            <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>
              无匹配结果
            </div>
          )}
          {hits.map((h) => (
            <div
              key={h.type + h.id}
              className="search-result"
              onClick={() => go(h)}
            >
              <div className="title">
                {h.icon ? h.icon + ' ' : ''}
                {h.title || '未命名页面'}
                <span className="search-kind">
                  {h.type === 'space' ? '空间' : '页面'}
                </span>
              </div>
              {h.snippet && <div className="snippet">{h.snippet}</div>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
