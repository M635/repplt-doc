'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useWorkspace } from './WorkspaceProvider';
import { Page } from '@/lib/types';

type DropPos = 'before' | 'after' | 'child';

interface TreeNode {
  page: Page;
  children: TreeNode[];
}

function buildTree(pages: Page[]): TreeNode[] {
  const byId = new Map<string, TreeNode>();
  pages.forEach((p) => byId.set(p.id, { page: p, children: [] }));
  const roots: TreeNode[] = [];
  pages.forEach((p) => {
    const node = byId.get(p.id)!;
    if (p.parentId && byId.has(p.parentId)) {
      byId.get(p.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  });
  const sortRec = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => (a.page.rank ?? 0) - (b.page.rank ?? 0));
    nodes.forEach((n) => sortRec(n.children));
  };
  sortRec(roots);
  return roots;
}

function posFromEvent(e: React.DragEvent): DropPos {
  const rect = e.currentTarget.getBoundingClientRect();
  const y = e.clientY - rect.top;
  const h = rect.height;
  if (y < h * 0.3) return 'before';
  if (y > h * 0.7) return 'after';
  return 'child';
}

function Node({
  node,
  spaceId,
  activeId,
  dragId,
  overId,
  overPos,
  setDragId,
  setOver,
  canDrop,
  onDropOnNode,
}: {
  node: TreeNode;
  spaceId: string;
  activeId: string | null;
  dragId: string | null;
  overId: string | null;
  overPos: DropPos | null;
  setDragId: (id: string | null) => void;
  setOver: (id: string | null, pos: DropPos | null) => void;
  canDrop: (targetId: string) => boolean;
  onDropOnNode: (targetId: string, pos: DropPos) => void;
}) {
  const router = useRouter();
  const { createPage, deletePage, duplicatePage } = useWorkspace();
  const [open, setOpen] = useState(true);
  const hasChildren = node.children.length > 0;
  const active = node.page.id === activeId;
  const isDragging = node.page.id === dragId;
  const isOver = node.page.id === overId;
  const dropCls = isOver
    ? overPos === 'child'
      ? ' drop-child'
      : overPos === 'before'
        ? ' drop-before'
        : ' drop-after'
    : '';

  const onDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('确定将该页面及其子页面移入回收站？')) return;
    deletePage(node.page.id);
  };

  const onDuplicate = (e: React.MouseEvent) => {
    e.stopPropagation();
    duplicatePage(node.page.id).then((p) =>
      router.push(`/s/${spaceId}/p/${p.id}`),
    );
  };

  const onAddChild = (e: React.MouseEvent) => {
    e.stopPropagation();
    createPage(node.page.id).then((p) =>
      router.push(`/s/${spaceId}/p/${p.id}`),
    );
  };

  return (
    <div>
      <div
        className={`tree-item${active ? ' active' : ''}${
          isDragging ? ' dragging' : ''
        }${dropCls}`}
        draggable
        onClick={() => router.push(`/s/${spaceId}/p/${node.page.id}`)}
        onDragStart={(e) => {
          e.stopPropagation();
          setDragId(node.page.id);
          e.dataTransfer.effectAllowed = 'move';
        }}
        onDragEnd={() => {
          setDragId(null);
          setOver(null, null);
        }}
        onDragOver={(e) => {
          if (!canDrop(node.page.id)) {
            e.stopPropagation();
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          setOver(node.page.id, posFromEvent(e));
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (!canDrop(node.page.id)) return;
          onDropOnNode(node.page.id, posFromEvent(e));
        }}
      >
        <span
          className="tree-toggle"
          onClick={(e) => {
            e.stopPropagation();
            if (hasChildren) setOpen((v) => !v);
          }}
        >
          {hasChildren ? (open ? '▾' : '▸') : '•'}
        </span>
        <span className="tree-label">
          {node.page.icon ? node.page.icon + ' ' : ''}
          {node.page.title || '未命名页面'}
        </span>
        <span className="tree-actions">
          <span title="新建子页面" onClick={onAddChild}>
            ＋
          </span>
          <span title="复制页面" onClick={onDuplicate}>
            ⧉
          </span>
          <span title="移到回收站" onClick={onDelete}>
            🗑
          </span>
        </span>
      </div>
      {open && hasChildren && (
        <div className="tree-children">
          {node.children.map((c) => (
            <Node
              key={c.page.id}
              node={c}
              spaceId={spaceId}
              activeId={activeId}
              dragId={dragId}
              overId={overId}
              overPos={overPos}
              setDragId={setDragId}
              setOver={setOver}
              canDrop={canDrop}
              onDropOnNode={onDropOnNode}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function PageTree({
  spaceId,
  activeId,
}: {
  spaceId: string;
  activeId: string | null;
}) {
  const { pages, movePage } = useWorkspace();
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [overPos, setOverPos] = useState<DropPos | null>(null);

  const byId = new Map(pages.map((p) => [p.id, p]));
  const setOver = (id: string | null, pos: DropPos | null) => {
    setOverId(id);
    setOverPos(pos);
  };
  const reset = () => {
    setDragId(null);
    setOverId(null);
    setOverPos(null);
  };

  // target 是否为 dragId 的后代（含自身由调用方排除）
  const isDescendant = (ancestorId: string, nodeId: string): boolean => {
    let cur = byId.get(nodeId);
    while (cur && cur.parentId) {
      if (cur.parentId === ancestorId) return true;
      cur = byId.get(cur.parentId);
    }
    return false;
  };

  const canDrop = (targetId: string): boolean =>
    dragId != null &&
    targetId !== dragId &&
    !isDescendant(dragId, targetId);

  // 计算落点 rank：before/after 为同级插入，child 为追加到子级末尾
  const computeRank = (targetId: string, pos: DropPos): number => {
    const target = byId.get(targetId);
    if (!target) return 1;
    if (pos === 'child') {
      const children = pages.filter(
        (p) => p.parentId === targetId && p.id !== dragId,
      );
      const max = children.reduce((m, p) => Math.max(m, p.rank ?? 0), 0);
      return max + 1;
    }
    const parentId = target.parentId ?? null;
    const sibs = pages
      .filter((p) => (p.parentId ?? null) === parentId && p.id !== dragId)
      .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
    const idx = sibs.findIndex((p) => p.id === targetId);
    const tr = target.rank ?? 0;
    if (pos === 'before') {
      const prev = sibs[idx - 1];
      return prev ? ((prev.rank ?? 0) + tr) / 2 : tr - 1;
    }
    // after
    const next = sibs[idx + 1];
    return next ? (tr + (next.rank ?? 0)) / 2 : tr + 1;
  };

  const onDropOnNode = (targetId: string, pos: DropPos) => {
    if (!canDrop(targetId) || dragId == null) return;
    const target = byId.get(targetId);
    const parentFor = pos === 'child' ? targetId : (target?.parentId ?? null);
    movePage(dragId, parentFor, computeRank(targetId, pos));
    reset();
  };

  const onDropOnRoot = () => {
    if (dragId == null) return;
    const roots = pages.filter(
      (p) => (p.parentId ?? null) === null && p.id !== dragId,
    );
    const max = roots.reduce((m, p) => Math.max(m, p.rank ?? 0), 0);
    movePage(dragId, null, max + 1);
    reset();
  };

  const tree = buildTree(pages);
  if (!tree.length) {
    return (
      <div
        className={`page-tree empty${dragId ? ' drag-active' : ''}`}
        onDragOver={(e) => {
          if (dragId) {
            e.preventDefault();
            setOver(null, null);
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          onDropOnRoot();
        }}
      >
        <div style={{ padding: '8px 10px', color: 'var(--text-muted)', fontSize: 13 }}>
          还没有页面
        </div>
      </div>
    );
  }
  return (
    <div
      className={`page-tree${dragId ? ' drag-active' : ''}`}
      onDragOver={(e) => {
        if (dragId) {
          e.preventDefault();
          setOver(null, null);
        }
      }}
      onDrop={(e) => {
        e.preventDefault();
        onDropOnRoot();
      }}
    >
      {tree.map((n) => (
        <Node
          key={n.page.id}
          node={n}
          spaceId={spaceId}
          activeId={activeId}
          dragId={dragId}
          overId={overId}
          overPos={overPos}
          setDragId={setDragId}
          setOver={setOver}
          canDrop={canDrop}
          onDropOnNode={onDropOnNode}
        />
      ))}
    </div>
  );
}
