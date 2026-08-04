import type { Space, Page } from '@/lib/types';

/**
 * 计算某个空间最近的活跃时间（毫秒时间戳）。
 *
 * 规则：
 * - 取空间内所有页面中最大的「更新时间」(updatedAt)，回退为「创建时间」(createdAt)；
 * - 若空间没有任何页面，则使用空间自身的创建时间 (space.createdAt)。
 *
 * 该值用于「最新更新」标签页的空间排序：活跃时间越新，排序越靠前。
 */
export function spaceLastActivity(space: Space, pages: Page[]): number {
  const ps = pages.filter((p) => p.spaceId === space.id);
  if (!ps.length) return new Date(space.createdAt).getTime();
  return Math.max(
    ...ps.map((p) => new Date(p.updatedAt || p.createdAt).getTime()),
  );
}

/**
 * 按「最新更新」规则对空间列表排序（倒序：活跃时间新的在前）。
 */
export function sortSpacesByActivity(
  spaces: Space[],
  pages: Page[],
): Space[] {
  return [...spaces].sort(
    (a, b) => spaceLastActivity(b, pages) - spaceLastActivity(a, pages),
  );
}
