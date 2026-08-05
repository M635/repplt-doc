import JSZip from 'jszip';
import type { Page, Space } from './types';
import { tiptapToMarkdown } from './markdown';
import { generateHTML } from '@tiptap/core';
import { editorExtensions } from '@/lib/editor-extensions';
import HTMLToDOCX from 'html-to-docx';

/** 触发浏览器下载一段文本 */
export function downloadText(
  filename: string,
  text: string,
  mime = 'text/markdown;charset=utf-8',
) {
  downloadBlob(new Blob([text], { type: mime }), filename);
}

/** 触发浏览器下载一个 Blob（如 zip） */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function sanitize(name: string): string {
  return (name || '未命名')
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80) || '未命名';
}

function escapeHtml(s: string): string {
  return (s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Blob 转 data: URI（用于把附件图片内联进导出文件，使导出自包含） */
function blobToDataUri(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result as string);
    fr.onerror = reject;
    fr.readAsDataURL(blob);
  });
}

/** 并发上限：避免一次性发起几十/上百个 fetch 打满浏览器连接数或撑爆内存 */
const INLINE_CONCURRENCY = 6;
const PAGE_CONCURRENCY = 6;

/** 简单的有界并发 map：同一时刻最多 limit 个任务在跑 */
async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await fn(items[idx]);
    }
  }
  const n = Math.max(1, Math.min(limit, items.length));
  await Promise.all(Array.from({ length: n }, () => worker()));
  return results;
}

/**
 * 把内容中的“本地附件图片”（/api/attachments/...）抓取为 data: URI 内联，
 * 使导出的 Markdown/HTML/JSON 自包含、可离线查看或迁移。
 * 性能优化：
 *  - cache 按 src 去重（缓存的是“进行中的 Promise”）：同一图片在一次导出内只抓取一次，
 *    并跨 MD/HTML/JSON 与跨页复用（避免 ZIP 导出时 .md 与 space.json 各抓一遍、
 *    以及同一图片在多页/多次出现时重复请求）。用 Promise 缓存可避免并发请求撞上
 *    缓存未写入而产生的“重复抓取”竞态。
 *  - 抓取并发受 INLINE_CONCURRENCY 限制，避免连接被瞬间打满、内存尖峰。
 * 外链图片（http/https）、已是 data: 的图片、抓取失败的图片均保持不变。
 */
export async function inlineImages(
  content: any,
  cache: Map<string, Promise<string | null>> = new Map(),
): Promise<any> {
  if (!content || !Array.isArray(content.content)) return content;
  const clone = JSON.parse(JSON.stringify(content));
  const targets: { src: string }[] = [];
  const collect = (n: any) => {
    if (!n) return;
    if (n.type === 'image' && n.attrs && typeof n.attrs.src === 'string') {
      targets.push(n.attrs);
    }
    if (Array.isArray(n.content)) n.content.forEach(collect);
  };
  collect(clone);

  // 仅对本地附件去重后并发抓取
  const uniqueSrcs = Array.from(
    new Set(targets.map((t) => t.src).filter((s) => typeof s === 'string' && s.startsWith('/'))),
  );

  // 拿到某 src 对应的 data: URI（优先用缓存的 Promise，保证并发只抓一次）
  const getDataUri = (src: string): Promise<string | null> => {
    let p = cache.get(src);
    if (!p) {
      p = (async () => {
        try {
          const res = await fetch(src);
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return await blobToDataUri(await res.blob());
        } catch {
          return null; // 抓取失败：返回 null，调用方保留原 src
        }
      })();
      cache.set(src, p);
    }
    return p;
  };

  await mapWithConcurrency(uniqueSrcs, INLINE_CONCURRENCY, async (src) => {
    const data = await getDataUri(src);
    if (data) for (const t of targets) if (t.src === src) t.src = data;
  });
  return clone;
}

/** 由 parentId 链计算每个页面的完整路径（数组形式，用于 zip 目录） */
function buildPathSegments(pages: Page[]): Map<string, string[]> {
  const byId = new Map(pages.map((p) => [p.id, p]));
  const cache = new Map<string, string[]>();
  const compute = (p: Page): string[] => {
    if (cache.has(p.id)) return cache.get(p.id)!;
    const seen = new Set<string>();
    const segs: string[] = [];
    let cur: Page | undefined = p;
    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id);
      segs.unshift(sanitize(cur.title || '未命名'));
      cur = cur.parentId ? byId.get(cur.parentId) : undefined;
    }
    cache.set(p.id, segs);
    return segs;
  };
  const map = new Map<string, string[]>();
  for (const p of pages) map.set(p.id, compute(p));
  return map;
}

/** 整个空间导出为单个 Markdown 文件（每页一个二级分节，图片内联为 data: URI） */
export async function spaceToMarkdown(
  space: Pick<Space, 'name'>,
  pages: Page[],
): Promise<string> {
  const cache = new Map<string, Promise<string | null>>();
  const header = `# 空间：${space.name}\n\n> 导出时间：${new Date().toLocaleString()}\n`;
  const sections = await mapWithConcurrency(pages, PAGE_CONCURRENCY, async (p) => {
    const body = tiptapToMarkdown(await inlineImages(p.content, cache));
    return `## ${p.title || '未命名页面'}\n\n${body}`;
  });
  return header + '\n---\n\n' + sections.join('\n\n---\n\n') + '\n';
}

/** 整个空间导出为单个 JSON 文件（无损、图片内联为 data: URI 便于迁移，可再导入） */
export async function spaceToJson(
  space: Pick<Space, 'name' | 'description'> & { slug?: string | null },
  pages: Page[],
  cache: Map<string, Promise<string | null>> = new Map(),
) {
  return {
    kind: 'repplt-space',
    space: { name: space.name, description: space.description ?? null, slug: space.slug ?? null },
    exportedAt: new Date().toISOString(),
    pages: await mapWithConcurrency(pages, PAGE_CONCURRENCY, async (p) => ({
      id: p.id,
      title: p.title,
      parentId: p.parentId,
      rank: p.rank,
      icon: p.icon,
      content: await inlineImages(p.content, cache),
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    })),
  };
}

/** 整个空间导出为 ZIP：每页一个 .md（按层级建目录，图片内联）+ manifest.json + space.json */
export async function buildSpaceZip(
  space: Pick<Space, 'name' | 'description'> & { slug?: string | null },
  pages: Page[],
): Promise<Blob> {
  const cache = new Map<string, Promise<string | null>>();
  const zip = new JSZip();
  const segs = buildPathSegments(pages);
  const used = new Set<string>();
  // 每页内容只内联一次，.md 与 space.json 复用同一份（共享 cache 避免重复抓取）
  const inlinedPages = await mapWithConcurrency(pages, PAGE_CONCURRENCY, async (p) => ({
    p,
    content: await inlineImages(p.content, cache),
  }));
  for (const { p, content } of inlinedPages) {
    const parts = segs.get(p.id) || [sanitize(p.title)];
    let rel = parts.join('/') + '.md';
    if (used.has(rel)) rel = parts.join('/') + `-${p.id.slice(0, 4)}.md`;
    used.add(rel);
    zip.file(rel, `# ${p.title || '未命名页面'}\n\n${tiptapToMarkdown(content)}`);
  }
  zip.file(
    'manifest.json',
    JSON.stringify(
      {
        space: { name: space.name, description: space.description ?? null },
        pages: pages.map((p) => ({
          id: p.id,
          title: p.title,
          parentId: p.parentId,
          path: (segs.get(p.id) || []).join(' / '),
        })),
      },
      null,
      2,
    ),
  );
  zip.file('space.json', JSON.stringify(await spaceToJson(space, pages, cache), null, 2));
  return zip.generateAsync({ type: 'blob' });
}

/** 单页导出为 Markdown 文本（图片内联为 data: URI） */
export async function pageToMarkdown(title: string, content: any): Promise<string> {
  return `# ${title || '未命名页面'}\n\n${tiptapToMarkdown(await inlineImages(content))}`;
}

/** 生成页面正文 HTML（含标题 H1，图片已内联为 data: URI），供“导出 HTML / Word”复用 */
async function buildBodyHtml(title: string, content: any): Promise<string> {
  const body = generateHTML(await inlineImages(content), editorExtensions);
  return `<h1>${escapeHtml(title)}</h1>\n${body}`;
}

/** 单页导出为 HTML 文档（图片内联为 data: URI，自包含可直接打开） */
export async function pageToHtml(title: string, content: any): Promise<string> {
  const body = await buildBodyHtml(title, content);
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>
  body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,"PingFang SC","Microsoft YaHei",sans-serif;max-width:820px;margin:48px auto;padding:0 16px;line-height:1.75;color:#1f2329}
  h1,h2,h3,h4,h5,h6{line-height:1.3;margin:1.4em 0 .6em}
  img{max-width:100%;height:auto;border-radius:4px}
  a{color:#3370ff;text-decoration:none}
  pre{background:#f5f6f7;padding:14px 16px;border-radius:8px;overflow:auto}
  code{background:#f5f6f7;padding:2px 5px;border-radius:4px;font-size:.92em}
  pre code{background:none;padding:0}
  table{border-collapse:collapse;margin:1em 0}
  td,th{border:1px solid #e5e6eb;padding:8px 12px;text-align:left}
  blockquote{margin:1em 0;padding:.4em 1em;color:#646a73;border-left:4px solid #d0d3d6;background:#f7f8fa}
  ul,ol{padding-left:1.6em}
  hr{border:none;border-top:1px solid #e5e6eb;margin:2em 0}
  .callout{border-left:4px solid #f5c518;background:#fffbe6;padding:10px 14px;border-radius:6px;margin:1em 0}
</style>
</head>
<body>
${body}
</body>
</html>`;
}

/**
 * 单页导出为 Word (.docx)：复用自包含 HTML（图片内联为 data: URI，便于嵌进 docx），
 * 由 html-to-docx 把 HTML 转成 .docx 的 ArrayBuffer，再包成 Blob 下载。
 */
export async function pageToWord(title: string, content: any): Promise<Blob> {
  const body = await buildBodyHtml(title, content);
  const buf = await HTMLToDOCX(body, null, {
    title: title || '未命名页面',
    fontSize: '11pt',
    margins: { top: 1200, right: 1200, bottom: 1200, left: 1200 },
  });
  return new Blob([buf], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

/** 整个空间导出为单个 HTML 文档（每页一段，图片内联） */
export async function spaceToHtml(
  space: Pick<Space, 'name'>,
  pages: Page[],
): Promise<string> {
  const cache = new Map<string, Promise<string | null>>();
  const sections = await mapWithConcurrency(pages, PAGE_CONCURRENCY, async (p) => {
    const body = generateHTML(await inlineImages(p.content, cache), editorExtensions);
    return `<section class="page">\n<h2>${escapeHtml(p.title || '未命名页面')}</h2>\n${body}\n</section>`;
  });
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(space.name)}</title>
<style>
  body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"PingFang SC","Microsoft YaHei",sans-serif;max-width:820px;margin:48px auto;padding:0 16px;line-height:1.75;color:#1f2329}
  h1,h2,h3{line-height:1.3;margin:1.4em 0 .6em}
  img{max-width:100%;height:auto;border-radius:4px}
  a{color:#3370ff;text-decoration:none}
  pre{background:#f5f6f7;padding:14px 16px;border-radius:8px;overflow:auto}
  code{background:#f5f6f7;padding:2px 5px;border-radius:4px;font-size:.92em}
  pre code{background:none;padding:0}
  table{border-collapse:collapse;margin:1em 0}
  td,th{border:1px solid #e5e6eb;padding:8px 12px;text-align:left}
  blockquote{margin:1em 0;padding:.4em 1em;color:#646a73;border-left:4px solid #d0d3d6;background:#f7f8fa}
  .page{border-top:1px solid #e5e6eb;padding-top:1em;margin-top:2em}
  .callout{border-left:4px solid #f5c518;background:#fffbe6;padding:10px 14px;border-radius:6px;margin:1em 0}
</style>
</head>
<body>
<h1>${escapeHtml(space.name)}</h1>
${sections.join('\n<hr>\n')}
</body>
</html>`;
}

/** 单页导出为 JSON 对象（图片内联为 data: URI，便于迁移） */
export async function pageToJson(title: string, content: any) {
  return { kind: 'repplt-page', title, content: await inlineImages(content) };
}
