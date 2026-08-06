import { Node, mergeAttributes } from '@tiptap/core';
import { ReactNodeViewRenderer, NodeViewWrapper } from '@tiptap/react';
import { useWorkspace } from './WorkspaceProvider';
import { useParams, useRouter } from 'next/navigation';
import type { Page } from '@/lib/types';

// 递归统计某个页面的全部后代数量（含多级子页面）
function countDescendants(pageId: string | null, pages: Page[]): number {
  let total = 0;
  for (const p of pages) {
    if (p.parentId === pageId) {
      total += 1 + countDescendants(p.id, pages);
    }
  }
  return total;
}

function PageLink({ p, spaceId }: { p: Page; spaceId: string | null }) {
  const router = useRouter();
  return (
    <a
      href={`/s/${spaceId}/p/${p.id}`}
      onClick={(e) => {
        e.preventDefault();
        router.push(`/s/${spaceId}/p/${p.id}`);
      }}
    >
      {p.icon ? <span className="cpi">{p.icon}</span> : null}
      <span>{p.title || '未命名页面'}</span>
    </a>
  );
}

// 递归渲染某父节点下的多级子页面列表
function ChildList({
  parentId,
  pages,
  spaceId,
  depth,
}: {
  parentId: string;
  pages: Page[];
  spaceId: string | null;
  depth: number;
}) {
  const kids = pages.filter((p) => p.parentId === parentId);
  if (kids.length === 0) return null;
  return (
    <ul className="child-pages-list" style={{ marginLeft: depth > 0 ? 18 : 0 }}>
      {kids.map((p) => (
        <li key={p.id} className="child-pages-item">
          <PageLink p={p} spaceId={spaceId} />
          <ChildList
            parentId={p.id}
            pages={pages}
            spaceId={spaceId}
            depth={depth + 1}
          />
        </li>
      ))}
    </ul>
  );
}

// 子页面目录（多级）：可在 /子页面 斜杠命令中插入，也可由编辑器在页面有子页面时自动渲染。
export function ChildPagesDirectory({
  pageId,
  pages,
  spaceId,
}: {
  pageId: string | null;
  pages: Page[];
  spaceId: string | null;
}) {
  const direct = pages.filter((p) => p.parentId === pageId);
  const total = countDescendants(pageId, pages);
  return (
    <>
      <div className="child-pages-head">
        <span className="child-pages-ico">📑</span>
        <span className="child-pages-title">子页面</span>
        <span className="child-pages-count">{total}</span>
      </div>
      {direct.length === 0 ? (
        <div className="child-pages-empty">暂无子页面</div>
      ) : (
        <ChildList
          parentId={pageId as string}
          pages={pages}
          spaceId={spaceId}
          depth={0}
        />
      )}
    </>
  );
}

// 子页面目录：在文档中插入一个“活的”目录块，列出当前页面的所有子页面（含多级）。
// 数据来自 WorkspaceProvider（与左侧页面树同源），新增/删除子页面后会自动刷新。
function ChildPagesView() {
  const params = useParams<{ spaceId?: string; pageId?: string }>();
  const { pages, currentSpaceId } = useWorkspace();
  const pageId = (params?.pageId as string) || null;
  return (
    <NodeViewWrapper className="child-pages" data-type="child-pages">
      <ChildPagesDirectory
        pageId={pageId}
        pages={pages}
        spaceId={currentSpaceId}
      />
    </NodeViewWrapper>
  );
}

export const ChildPages = Node.create({
  name: 'childPages',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: false,

  parseHTML() {
    return [{ tag: 'div[data-type="child-pages"]' }];
  },

  renderHTML() {
    return [
      'div',
      mergeAttributes({ 'data-type': 'child-pages', class: 'child-pages' }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ChildPagesView);
  },
});
