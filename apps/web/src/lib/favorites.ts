'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';

/**
 * 页面收藏（后端持久化，跨设备同步）。
 * 返回：
 * - favs: 收藏页面的 id 集合（全局，跨空间）
 * - toggle: 收藏/取消收藏（乐观更新，失败回滚）
 * - loaded: 是否已从后端加载
 */
export function useFavorites() {
  const [favs, setFavs] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .listFavoritePages()
      .then((list) => {
        if (!cancelled) setFavs(new Set(list.map((p) => p.id)));
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = useCallback(
    async (id: string) => {
      const isFav = favs.has(id);
      // 乐观更新
      setFavs((prev) => {
        const next = new Set(prev);
        if (isFav) next.delete(id);
        else next.add(id);
        return next;
      });
      try {
        if (isFav) await api.removePageFavorite(id);
        else await api.addPageFavorite(id);
      } catch {
        // 回滚
        setFavs((prev) => {
          const next = new Set(prev);
          if (isFav) next.add(id);
          else next.delete(id);
          return next;
        });
      }
    },
    [favs],
  );

  return { favs, toggle, loaded };
}
