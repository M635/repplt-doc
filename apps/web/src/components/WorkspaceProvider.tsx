'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  ReactNode,
} from 'react';
import { api } from '@/lib/api';
import { Space, Page, CreateSpaceMember } from '@/lib/types';

interface WorkspaceState {
  spaces: Space[];
  currentSpaceId: string | null;
  currentSpace: Space | null;
  pages: Page[];
  spacesLoading: boolean;
  pagesLoading: boolean;
  ensureSpaces: () => Promise<void>;
  refreshSpaces: () => Promise<void>;
  selectSpace: (id: string) => Promise<void>;
  clearSpace: () => void;
  createSpace: (data: {
    name: string;
    description?: string;
    allowSharing?: boolean;
    members?: CreateSpaceMember[];
  }) => Promise<Space>;
  updateSpace: (
    id: string,
    data: {
      name?: string;
      description?: string;
      allowSharing?: boolean;
      members?: CreateSpaceMember[];
    },
  ) => Promise<void>;
  renameSpace: (id: string, name: string) => Promise<void>;
  deleteSpace: (id: string) => Promise<void>;
  createPage: (parentId: string | null, title?: string) => Promise<Page>;
  deletePage: (id: string) => Promise<void>;
  duplicatePage: (id: string) => Promise<Page>;
  movePage: (id: string, parentId: string | null, rank?: number) => Promise<void>;
  updatePage: (id: string, patch: Partial<Page>) => void;
  refreshPages: () => Promise<void>;
  outlineOpen: boolean;
  toggleOutline: () => void;
}

const WorkspaceContext = createContext<WorkspaceState | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [currentSpaceId, setCurrentSpaceId] = useState<string | null>(null);
  const [pages, setPages] = useState<Page[]>([]);
  const [spacesLoading, setSpacesLoading] = useState(true);
  const [pagesLoading, setPagesLoading] = useState(false);
  const [outlineOpen, setOutlineOpen] = useState(false);
  const toggleOutline = useCallback(() => setOutlineOpen((v) => !v), []);

  const ensureSpaces = useCallback(async () => {
    if (spaces.length) return;
    setSpacesLoading(true);
    try {
      const list = await api.listSpaces();
      setSpaces(list);
    } finally {
      setSpacesLoading(false);
    }
  }, [spaces.length]);

  const refreshSpaces = useCallback(async () => {
    setSpacesLoading(true);
    try {
      const list = await api.listSpaces();
      setSpaces(list);
    } finally {
      setSpacesLoading(false);
    }
  }, []);

  const refreshPages = useCallback(async () => {
    if (!currentSpaceId) return;
    setPagesLoading(true);
    try {
      const list = await api.listPages(currentSpaceId);
      setPages(list);
    } finally {
      setPagesLoading(false);
    }
  }, [currentSpaceId]);

  const selectSpace = useCallback(
    async (id: string) => {
      setCurrentSpaceId(id);
      setPagesLoading(true);
      try {
        const list = await api.listPages(id);
        setPages(list);
      } finally {
        setPagesLoading(false);
      }
    },
    [],
  );

  const clearSpace = useCallback(() => {
    setCurrentSpaceId(null);
  }, []);

  const createSpace = useCallback(
    async (data: {
      name: string;
      description?: string;
      allowSharing?: boolean;
      members?: CreateSpaceMember[];
    }) => {
      const space = await api.createSpace(data);
      setSpaces((prev) => [...prev, space]);
      await selectSpace(space.id);
      return space;
    },
    [selectSpace],
  );

  const updateSpace = useCallback(
    async (
      id: string,
      data: {
        name?: string;
        description?: string;
        allowSharing?: boolean;
        members?: CreateSpaceMember[];
      },
    ) => {
      const updated = await api.updateSpace(id, data);
      setSpaces((prev) =>
        prev.map((s) => (s.id === id ? { ...s, ...updated } : s)),
      );
    },
    [],
  );

  const renameSpace = useCallback(
    async (id: string, name: string) => {
      await api.renameSpace(id, name);
      setSpaces((prev) =>
        prev.map((s) => (s.id === id ? { ...s, name } : s)),
      );
    },
    [],
  );

  const deleteSpace = useCallback(
    async (id: string) => {
      await api.deleteSpace(id);
      setSpaces((prev) => prev.filter((s) => s.id !== id));
      if (currentSpaceId === id) setCurrentSpaceId(null);
    },
    [currentSpaceId],
  );

  const duplicatePage = useCallback(
    async (id: string) => {
      const page = await api.duplicatePage(id);
      await refreshPages();
      return page;
    },
    [refreshPages],
  );

  const createPage = useCallback(
    async (parentId: string | null, title?: string) => {
      if (!currentSpaceId) throw new Error('尚未选择空间');
      const page = await api.createPage(currentSpaceId, parentId, title);
      setPages((prev) => [...prev, page]);
      // 新建子页面时，若其父页面正文还没有子页面目录块，则自动补上一个（即使父页面为空）
      if (parentId) {
        try {
          const parent = await api.getPage(parentId);
          const content = parent.content;
          const doc =
            content && content.type === 'doc'
              ? content
              : { type: 'doc', content: [] as any[] };
          const hasBlock = JSON.stringify(doc).includes('"type":"childPages"');
          if (!hasBlock) {
            await api.updatePage(parentId, {
              content: {
                ...doc,
                content: [...(doc.content || []), { type: 'childPages' }],
              },
            });
          }
        } catch {
          /* 自动补充目录失败不影响建页 */
        }
      }
      return page;
    },
    [currentSpaceId],
  );

  const deletePage = useCallback(
    async (id: string) => {
      await api.deletePage(id);
      await refreshPages();
    },
    [refreshPages],
  );

  const movePage = useCallback(
    async (id: string, parentId: string | null, rank?: number) => {
      await api.movePage(id, parentId, rank);
      await refreshPages();
    },
    [refreshPages],
  );

  const updatePage = useCallback((id: string, patch: Partial<Page>) => {
    setPages((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    );
  }, []);

  useEffect(() => {
    ensureSpaces();
  }, [ensureSpaces]);

  const currentSpace =
    spaces.find((s) => s.id === currentSpaceId) || null;

  return (
    <WorkspaceContext.Provider
      value={{
        spaces,
        currentSpaceId,
        currentSpace,
        pages,
        spacesLoading,
        pagesLoading,
        ensureSpaces,
        refreshSpaces,
        selectSpace,
        clearSpace,
        createSpace,
        updateSpace,
        renameSpace,
        deleteSpace,
        createPage,
        deletePage,
        duplicatePage,
        movePage,
        updatePage,
        refreshPages,
        outlineOpen,
        toggleOutline,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceState {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace 必须在 WorkspaceProvider 内使用');
  return ctx;
}
