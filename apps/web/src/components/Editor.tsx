'use client';

import { useReducer, useRef, useState, useEffect, useCallback, useLayoutEffect } from 'react';
import { useEditor, EditorContent, BubbleMenu } from '@tiptap/react';
import EmojiPicker from './EmojiPicker';
import { api } from '@/lib/api';
import { rehostEnabled } from '@/lib/prefs';
import { editorExtensions } from '@/lib/editor-extensions';
import { isExternalSrc, isDataUri, dataUriToFile } from '@/lib/rehost-helpers';
import { useWorkspace } from './WorkspaceProvider';
import { ChildPagesDirectory } from './ChildPages';
import type { Editor as TiptapEditor } from '@tiptap/react';

interface SlashItem {
  key: string;
  title: string;
  sub: string;
  icon: string;
  run: (e: TiptapEditor) => void;
  isImage?: boolean;
}

const SLASH_ITEMS: SlashItem[] = [
  { key: 'text', title: '文本', sub: '普通段落', icon: '¶', run: (e) => e.chain().focus().setParagraph().run() },
  { key: 'h1', title: '一级标题', sub: '大号标题', icon: 'H1', run: (e) => e.chain().focus().toggleHeading({ level: 1 }).run() },
  { key: 'h2', title: '二级标题', sub: '中号标题', icon: 'H2', run: (e) => e.chain().focus().toggleHeading({ level: 2 }).run() },
  { key: 'h3', title: '三级标题', sub: '小号标题', icon: 'H3', run: (e) => e.chain().focus().toggleHeading({ level: 3 }).run() },
  { key: 'todo', title: '待办列表', sub: '带复选框的任务', icon: '☑', run: (e) => e.chain().focus().toggleTaskList().run() },
  { key: 'bullet', title: '无序列表', sub: '圆点列表', icon: '•', run: (e) => e.chain().focus().toggleBulletList().run() },
  { key: 'ordered', title: '有序列表', sub: '数字列表', icon: '1.', run: (e) => e.chain().focus().toggleOrderedList().run() },
  { key: 'quote', title: '引用', sub: '引用块', icon: '❝', run: (e) => e.chain().focus().toggleBlockquote().run() },
  { key: 'code', title: '代码块', sub: '等宽代码', icon: '</>', run: (e) => e.chain().focus().toggleCodeBlock().run() },
  { key: 'divider', title: '分割线', sub: '水平分隔线', icon: '―', run: (e) => e.chain().focus().setHorizontalRule().run() },
  { key: 'table', title: '表格', sub: '插入 3×3 表格', icon: '▦', run: (e) => e.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
  { key: 'callout', title: '标注', sub: '高亮提示框', icon: '💡', run: (e) => e.chain().focus().setNode('callout').run() },
  { key: 'image', title: '图片', sub: '上传图片', icon: '🖼', run: () => {}, isImage: true },
  { key: 'subpage', title: '子页面', sub: '列出当前页面的所有子页面', icon: '📑', run: (e) => e.chain().focus().insertContent({ type: 'childPages' }).run() },
];

function filterSlash(query: string): SlashItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return SLASH_ITEMS;
  return SLASH_ITEMS.filter(
    (i) => i.title.toLowerCase().includes(q) || i.key.includes(q),
  );
}

interface SlashState {
  open: boolean;
  query: string;
  from: number;
  to: number;
  top: number;
  left: number;
  index: number;
}

const CLOSED: SlashState = {
  open: false,
  query: '',
  from: 0,
  to: 0,
  top: 0,
  left: 0,
  index: 0,
};

export default function Editor({
  pageId,
  initialTitle,
  initialContent,
  initialIcon,
  onSaved,
  onIconChange,
  onTitleChange,
}: {
  pageId: string;
  initialTitle: string;
  initialContent: any;
  initialIcon?: string | null;
  onSaved?: () => void;
  onIconChange?: (icon: string | null) => void;
  onTitleChange?: (title: string) => void;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [saved, setSaved] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [icon, setIcon] = useState<string | null>(initialIcon ?? null);
  const [showEmoji, setShowEmoji] = useState(false);
  const [slash, setSlash] = useState<SlashState>(CLOSED);
  const titleRef = useRef(initialTitle);
  const contentRef = useRef(initialContent);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const editorRef = useRef<TiptapEditor | null>(null);
  const slashRef = useRef<SlashState>(CLOSED);
  slashRef.current = slash;
  const { currentSpaceId, pages, outlineOpen, toggleOutline } = useWorkspace();
  const [, force] = useReducer((x) => x + 1, 0);

  const [headings, setHeadings] = useState<
    { level: number; text: string; pos: number }[]
  >([]);
  const [activePos, setActivePos] = useState<number>(-1);
  // DOM 节点引用（与 headings 同序），用于滚动监听计算当前章节
  const headingElsRef = useRef<HTMLElement[]>([]);
  const scrollBoxRef = useRef<HTMLElement | null>(null);

  // 依据滚动位置高亮当前章节（scroll-spy）
  const updateActiveOnScroll = useCallback(() => {
    const box = scrollBoxRef.current;
    const els = headingElsRef.current;
    if (!box || els.length === 0) return;
    const boxTop = box.getBoundingClientRect().top;
    const offset = 100; // 距离视口顶部多少像素内算作“当前”
    let active = 0;
    for (let i = 0; i < els.length; i++) {
      const topRel = els[i].getBoundingClientRect().top - boxTop;
      if (topRel <= offset) active = i;
      else break;
    }
    setActivePos((prev) => (prev === active ? prev : active));
  }, []);

  const collectHeadings = () => {
    const ed = editorRef.current;
    if (!ed) return;
    const res: { level: number; text: string; pos: number }[] = [];
    ed.state.doc.descendants((node, pos) => {
      if (node.type.name === 'heading') {
        const text = node.textContent || '无标题';
        res.push({ level: node.attrs.level, text, pos });
      }
    });
    setHeadings(res);
    // 同步收集对应的 DOM 节点（文档顺序与 headings 一致）
    headingElsRef.current = Array.from(
      ed.view.dom.querySelectorAll('h1, h2, h3'),
    ) as HTMLElement[];
    updateActiveOnScroll();
  };

  const refreshSlash = () => {
    const ed = editorRef.current;
    if (!ed) return;
    const { state } = ed;
    const { $from, from } = state.selection;
    const textBefore = state.doc.textBetween($from.start(), from, '\n', '\0');
    const m = /(\s|^)\/([^\s/]*)$/.exec(textBefore);
    if (m && $from.parent.type.name === 'paragraph') {
      const query = m[2];
      try {
        const coords = ed.view.coordsAtPos(from);
        setSlash({
          open: true,
          query,
          from: from - query.length - 1,
          to: from,
          top: coords.bottom,
          left: coords.left,
          index: 0,
        });
      } catch {
        /* ignore */
      }
    } else if (slashRef.current.open) {
      setSlash({ ...slashRef.current, open: false });
    }
  };

  const editor = useEditor({
    extensions: editorExtensions,
    content: initialContent || { type: 'doc', content: [] },
    onUpdate: ({ editor }) => {
      contentRef.current = editor.getJSON();
      refreshSlash();
      collectHeadings();
      scheduleSave();
      force();
    },
    onSelectionUpdate: () => {
      refreshSlash();
      collectHeadings();
      force();
    },
    editorProps: {
      attributes: { class: 'doc-editor' },
      handlePaste: (_view, event) => {
        const files = Array.from(event.clipboardData?.files || []);
        const imgs = files.filter((f) => f.type.startsWith('image/'));
        if (imgs.length) {
          imgs.forEach((f) => uploadImageFile(f));
          return true;
        }
        const html = event.clipboardData?.getData('text/html') || '';
        if (html && /<img/i.test(html)) {
          if (!rehostEnabled()) return false; // 保留外链，走默认粘贴
          rehostAndInsert(html);
          return true;
        }
        return false;
      },
      handleDrop: (_view, event) => {
        const files = Array.from(event.dataTransfer?.files || []);
        const imgs = files.filter((f) => f.type.startsWith('image/'));
        if (imgs.length) {
          event.preventDefault();
          imgs.forEach((f) => uploadImageFile(f));
          return true;
        }
        const html = event.dataTransfer?.getData('text/html') || '';
        if (html && /<img/i.test(html)) {
          if (!rehostEnabled()) return false; // 保留外链，走默认拖放
          event.preventDefault();
          rehostAndInsert(html);
          return true;
        }
        return false;
      },
      handleKeyDown: (_view, event) => {
        const s = slashRef.current;
        if (!s.open) return false;
        const items = filterSlash(s.query);
        if (!items.length) return false;
        if (event.key === 'ArrowDown') {
          setSlash({ ...s, index: (s.index + 1) % items.length });
          return true;
        }
        if (event.key === 'ArrowUp') {
          setSlash({ ...s, index: (s.index - 1 + items.length) % items.length });
          return true;
        }
        if (event.key === 'Enter') {
          event.preventDefault();
          selectItem(items[s.index]);
          return true;
        }
        if (event.key === 'Escape') {
          setSlash({ ...s, open: false });
          return true;
        }
        return false;
      },
    },
  });

  editorRef.current = editor;

  // 斜杠菜单若在编辑器底部附近弹出，可能被视口裁剪；
  // 空间不足时改为显示在光标上方（必要时左移），保证完整可见。
  const menuRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!slash.open || !menuRef.current) return;
    const el = menuRef.current;
    const h = el.offsetHeight;
    const w = el.offsetWidth;
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    let top = slash.top + 4;
    if (top + h > vh - 8) top = Math.max(8, slash.top - h - 8);
    let left = slash.left;
    if (left + w > vw - 8) left = Math.max(8, vw - w - 8);
    el.style.top = `${top}px`;
    el.style.left = `${left}px`;
  }, [slash.open, slash.top, slash.left]);

  // 初始内容的大纲收集 + 绑定滚动监听
  useEffect(() => {
    if (!editor) return;
    const ed = editor;
    const box = ed.view.dom.closest('.content') as HTMLElement | null;
    scrollBoxRef.current = box;
    // 立即收集一次
    collectHeadings();
    // 编辑器内容可能在创建后异步渲染到 DOM，延迟再收集一次，
    // 避免切页后（Editor 重新挂载）大纲标题漏收集 / 显示为空
    const raf = requestAnimationFrame(() => collectHeadings());
    // 文档内容变化时实时刷新大纲（含切页后的新内容）
    ed.on('update', collectHeadings);
    const handler = () => updateActiveOnScroll();
    box?.addEventListener('scroll', handler, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      ed.off('update', collectHeadings);
      box?.removeEventListener('scroll', handler);
    };
  }, [editor, updateActiveOnScroll]);

  function scheduleSave() {
    setSaved(false);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      api
        .updatePage(pageId, {
          title: titleRef.current,
          content: contentRef.current,
        })
        .then(() => {
          setSaved(true);
          onSaved?.();
        })
        .catch(() => setSaved(false));
    }, 800);
  }

  const onTitleInput = (value: string) => {
    setTitle(value);
    titleRef.current = value;
    onTitleChange?.(value);
    scheduleSave();
  };

  const selectItem = (item: SlashItem) => {
    const ed = editorRef.current;
    const s = slashRef.current;
    if (!ed || !s.open) return;
    ed.chain().focus().deleteRange({ from: s.from, to: s.to }).run();
    setSlash({ ...s, open: false });
    if (item.isImage) {
      imageInput.current?.click();
      return;
    }
    item.run(ed);
  };

  const setLink = () => {
    if (!editor) return;
    const prev = editor.getAttributes('link').href as string | undefined;
    const url = window.prompt('链接地址', prev || 'https://');
    if (url === null) return;
    if (url === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
  };

  const uploadImageFile = (file: File) => {
    if (!editor) return;
    if (!file.type.startsWith('image/')) return;
    setUploading(true);
    (async () => {
      try {
        const att = await api.uploadAttachment(file, currentSpaceId);
        editor.chain().focus().setImage({ src: att.url!, alt: att.filename }).run();
      } catch (err: any) {
        alert(err?.message || '图片上传失败');
      } finally {
        setUploading(false);
      }
    })();
  };

  const onPickImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) uploadImageFile(file);
  };

  // 把 HTML 中所有的外链/内嵌图片转存到本存储，返回转存后的 HTML
  const rehostHtmlImages = async (html: string): Promise<string> => {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const imgs = Array.from(doc.querySelectorAll('img'));
    for (const img of imgs) {
      const src = img.getAttribute('src') || '';
      try {
        if (isExternalSrc(src)) {
          const att = await api.importImageFromUrl(src, currentSpaceId);
          if (att && att.url) img.setAttribute('src', att.url);
        } else if (isDataUri(src)) {
          const att = await api.uploadAttachment(dataUriToFile(src), currentSpaceId);
          if (att && att.url) img.setAttribute('src', att.url);
        }
      } catch {
        /* 转存失败则保留原链接 */
      }
    }
    return doc.body.innerHTML;
  };

  const rehostAndInsert = async (html: string) => {
    if (!editor) return;
    try {
      const out = await rehostHtmlImages(html);
      editor.chain().focus().insertContent(out).run();
    } catch {
      try {
        editor.chain().focus().insertContent(html).run();
      } catch {
        /* ignore */
      }
    }
  };

  const onPickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editor) return;
    (async () => {
      setUploading(true);
      try {
        const att = await api.uploadAttachment(file, currentSpaceId);
        editor
          .chain()
          .focus()
          .insertContent(
            `<a href="${att.url}" target="_blank" rel="noopener">${att.filename}</a>`,
          )
          .run();
      } catch (err: any) {
        alert(err?.message || '附件上传失败');
      } finally {
        setUploading(false);
      }
    })();
  };

  const slashItems = filterSlash(slash.query);

  const ToolBtn = ({
    label,
    title,
    active,
    onClick,
    disabled,
  }: {
    label: string;
    title?: string;
    active?: boolean;
    onClick: () => void;
    disabled?: boolean;
  }) => (
    <button
      type="button"
      className={`tool-btn ${active ? 'active' : ''}`}
      title={title || label}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      disabled={disabled}
    >
      {label}
    </button>
  );

  return (
    <div className="editor-page">
      <div className="editor-layout">
      <div className="editor-col">
      <div className="editor-toolbar">
        <ToolBtn label="B" title="粗体" active={editor?.isActive('bold')} onClick={() => editor?.chain().focus().toggleBold().run()} />
        <ToolBtn label="I" title="斜体" active={editor?.isActive('italic')} onClick={() => editor?.chain().focus().toggleItalic().run()} />
        <ToolBtn label="U" title="下划线" active={editor?.isActive('underline')} onClick={() => editor?.chain().focus().toggleUnderline().run()} />
        <ToolBtn label="S" title="删除线" active={editor?.isActive('strike')} onClick={() => editor?.chain().focus().toggleStrike().run()} />
        <span className="tool-sep" />
        <ToolBtn label="H1" title="一级标题" active={editor?.isActive('heading', { level: 1 })} onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()} />
        <ToolBtn label="H2" title="二级标题" active={editor?.isActive('heading', { level: 2 })} onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()} />
        <ToolBtn label="H3" title="三级标题" active={editor?.isActive('heading', { level: 3 })} onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()} />
        <span className="tool-sep" />
        <ToolBtn label="• 列表" title="无序列表" active={editor?.isActive('bulletList')} onClick={() => editor?.chain().focus().toggleBulletList().run()} />
        <ToolBtn label="1. 列表" title="有序列表" active={editor?.isActive('orderedList')} onClick={() => editor?.chain().focus().toggleOrderedList().run()} />
        <ToolBtn label="☑ 待办" title="待办列表" active={editor?.isActive('taskList')} onClick={() => editor?.chain().focus().toggleTaskList().run()} />
        <ToolBtn label="❝ 引用" title="引用" active={editor?.isActive('blockquote')} onClick={() => editor?.chain().focus().toggleBlockquote().run()} />
        <ToolBtn label="</> 代码" title="代码块" active={editor?.isActive('codeBlock')} onClick={() => editor?.chain().focus().toggleCodeBlock().run()} />
        <ToolBtn label="▦ 表格" title="插入表格" onClick={() => editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} />
        <ToolBtn label="💡 标注" title="标注块" active={editor?.isActive('callout')} onClick={() => editor?.chain().focus().setNode('callout').run()} />
        <span className="tool-sep" />
        <ToolBtn label="🔗 链接" title="链接" active={editor?.isActive('link')} onClick={setLink} />
        <ToolBtn label="🖼 图片" title="上传图片" onClick={() => imageInput.current?.click()} disabled={uploading} />
        <ToolBtn label="📎 附件" title="上传附件" onClick={() => fileInput.current?.click()} disabled={uploading} />
        {uploading && <span className="tool-hint">上传中…</span>}
      </div>

      <div className="page-head-row">
        <div className="page-head">
          <button
            type="button"
            className="page-icon"
            title="设置页面图标"
            onClick={() => setShowEmoji((v) => !v)}
          >
            {icon ? icon : <span className="page-icon-empty">😀</span>}
          </button>
          <input
            className="editor-title"
            placeholder="无标题"
            value={title}
            onChange={(e) => onTitleInput(e.target.value)}
          />
        </div>
        {showEmoji && (
          <>
            <div className="pop-overlay" onClick={() => setShowEmoji(false)} />
            <div className="emoji-pop-wrap">
              <EmojiPicker
                onPick={(e) => {
                  setIcon(e);
                  setShowEmoji(false);
                  onIconChange?.(e);
                }}
                onRemove={() => {
                  setIcon(null);
                  setShowEmoji(false);
                  onIconChange?.(null);
                }}
              />
            </div>
          </>
        )}
      </div>

      {editor && (
        <BubbleMenu
          editor={editor}
          tippyOptions={{ duration: 100 }}
          shouldShow={({ editor: ed, from, to }) =>
            from !== to && !ed.isActive('codeBlock') && !ed.isActive('image') && !ed.isActive('table')
          }
          className="bubble-menu"
        >
          <button className="bm-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleBold().run()}>B</button>
          <button className="bm-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleItalic().run()}><i>I</i></button>
          <button className="bm-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleUnderline().run()}>U</button>
          <button className="bm-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleStrike().run()}>S</button>
          <button className="bm-btn" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleCode().run()}>{'<>'}</button>
          <button className="bm-btn" onMouseDown={(e) => e.preventDefault()} onClick={setLink}>🔗</button>
        </BubbleMenu>
      )}

      {editor && (
        <BubbleMenu
          editor={editor}
          tippyOptions={{ duration: 100, placement: 'top' }}
          shouldShow={({ editor: ed }) => ed.isActive('table')}
          className="bubble-menu table-bubble"
        >
          <button className="bm-btn" title="在上方插入行" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().addRowBefore().run()}>⬆行</button>
          <button className="bm-btn" title="在下方插入行" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().addRowAfter().run()}>⬇行</button>
          <button className="bm-btn" title="在左侧插入列" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().addColumnBefore().run()}>⬅列</button>
          <button className="bm-btn" title="在右侧插入列" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().addColumnAfter().run()}>➡列</button>
          <button className="bm-btn" title="删除行" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().deleteRow().run()}>✕行</button>
          <button className="bm-btn" title="删除列" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().deleteColumn().run()}>✕列</button>
          <button className="bm-btn" title="删除表格" onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().deleteTable().run()}>🗑表</button>
        </BubbleMenu>
      )}

      <EditorContent editor={editor} />

      {/* 子页面目录：页面有子页面且正文未手动插入 /子页面 块时，自动在底部渲染 */}
      {(() => {
        const hasChildren = pages.some((p) => p.parentId === pageId);
        const docHasBlock =
          editor && JSON.stringify(editor.getJSON()).includes('"type":"childPages"');
        if (!hasChildren || docHasBlock) return null;
        return (
          <div className="child-pages child-pages-auto">
            <ChildPagesDirectory
              pageId={pageId}
              pages={pages}
              spaceId={currentSpaceId}
            />
          </div>
        );
      })()}

      {slash.open && slashItems.length > 0 && (
        <div className="slash-menu" ref={menuRef} style={{ top: slash.top + 4, left: slash.left }} onMouseDown={(e) => e.preventDefault()}>
          {slashItems.map((item, i) => (
            <div
              key={item.key}
              className={`slash-item ${i === slash.index ? 'active' : ''}`}
              onMouseEnter={() => setSlash((s) => ({ ...s, index: i }))}
              onClick={() => selectItem(item)}
            >
              <span className="slash-ico">{item.icon}</span>
              <span className="slash-text">
                <span className="slash-title">{item.title}</span>
                <span className="slash-sub">{item.sub}</span>
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="save-hint" style={{ marginTop: 10 }}>
        {saved ? '已保存' : '保存中…'}
      </div>

      <input ref={imageInput} type="file" accept="image/*" style={{ display: 'none' }} onChange={onPickImage} />
      <input ref={fileInput} type="file" style={{ display: 'none' }} onChange={onPickFile} />
      </div>

      {outlineOpen && (
        <aside className="editor-toc">
          <div className="toc-title">
            <span>大纲</span>
            <button
              className="toc-close"
              title="收起大纲"
              onClick={toggleOutline}
            >
              ×
            </button>
          </div>
          {headings.length === 0 ? (
            <div className="toc-empty">还没有标题</div>
          ) : (
            <ul className="toc-list">
              {headings.map((h, i) => (
                <li
                  key={i}
                  className={`toc-item toc-h${h.level} ${
                    i === activePos ? 'active' : ''
                  }`}
                  onClick={() => {
                    const el = headingElsRef.current[i];
                    const box = scrollBoxRef.current;
                    if (el && box) {
                      const top =
                        el.getBoundingClientRect().top -
                        box.getBoundingClientRect().top +
                        box.scrollTop -
                        80;
                      box.scrollTo({ top, behavior: 'smooth' });
                    }
                    editor?.chain().focus().setTextSelection(h.pos + 1).run();
                  }}
                >
                  {h.text}
                </li>
              ))}
            </ul>
          )}
        </aside>
      )}
      </div>
    </div>
  );
}
