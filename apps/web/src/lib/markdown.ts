// tiptap JSON（ProseMirror doc）与 Markdown 互转工具。
// 覆盖本项目编辑器使用的节点：heading/paragraph/bulletList/orderedList/listItem/
// taskList/taskItem/blockquote/codeBlock/table/image/callout/horizontalRule/text(marks)/
// hardBreak。未知节点降级为纯文本，保证不丢数据。

type TiptapNode = {
  type?: string;
  attrs?: Record<string, any>;
  content?: TiptapNode[];
  text?: string;
  marks?: { type: string; attrs?: Record<string, any> }[];
};

/* ---------------- tiptap JSON -> Markdown ---------------- */

function inlineToMd(node: TiptapNode): string {
  if (node.type === 'text') {
    let text = node.text ?? '';
    const marks = node.marks ?? [];
    // 由内向外包裹：code 最内，其次 bold/italic/strike，link 最外
    for (const m of marks) {
      if (m.type === 'code') text = '`' + text + '`';
    }
    for (const m of marks) {
      if (m.type === 'bold') text = '**' + text + '**';
      else if (m.type === 'italic') text = '*' + text + '*';
      else if (m.type === 'strike') text = '~~' + text + '~~';
    }
    for (const m of marks) {
      if (m.type === 'link') {
        const href = m.attrs?.href ?? '';
        const title = m.attrs?.title;
        text = title ? `[${text}](${href} "${title}")` : `[${text}](${href})`;
      }
    }
    return text;
  }
  if (node.type === 'hardBreak') return '  \n';
  if (node.content) return node.content.map(inlineToMd).join('');
  return '';
}

function indentLines(text: string, prefix: string): string {
  return text
    .split('\n')
    .map((l, i) => (i === 0 ? l : prefix + l))
    .join('\n');
}

function blockToMd(node: TiptapNode, depth = 0): string {
  const indent = '  '.repeat(depth);
  switch (node.type) {
    case 'heading': {
      const level = Math.min(Math.max(node.attrs?.level ?? 1, 1), 6);
      return '#'.repeat(level) + ' ' + inlineToMd(node);
    }
    case 'paragraph': {
      const txt = inlineToMd(node);
      return txt;
    }
    case 'bulletList': {
      const items = (node.content ?? []).map((it) => blockToMd(it, depth + 1));
      return items.map((s) => '- ' + indentLines(s, indent + '  ')).join('\n');
    }
    case 'orderedList': {
      const items = (node.content ?? []).map((it) => blockToMd(it, depth + 1));
      return items
        .map((s, i) => `${i + 1}. ` + indentLines(s, indent + '   '))
        .join('\n');
    }
    case 'taskList': {
      const items = (node.content ?? []).map((it) => blockToMd(it, depth + 1));
      return items.map((s) => '- ' + indentLines(s, indent + '  ')).join('\n');
    }
    case 'listItem':
    case 'taskItem': {
      const checked = node.type === 'taskItem' ? !!node.attrs?.checked : false;
      const prefix = node.type === 'taskItem' ? (checked ? '[x] ' : '[ ] ') : '';
      const blocks = node.content ?? [];
      const first = blocks[0];
      let out = '';
      if (first && first.type === 'paragraph') {
        out = prefix + inlineToMd(first);
        for (let i = 1; i < blocks.length; i++) {
          out += '\n' + blockToMd(blocks[i], depth);
        }
      } else {
        out = prefix + blocks.map((b) => blockToMd(b, depth)).join('\n');
      }
      return out;
    }
    case 'blockquote': {
      const inner = (node.content ?? []).map((b) => blockToMd(b, depth)).join('\n\n');
      return inner
        .split('\n')
        .map((l) => '> ' + l)
        .join('\n');
    }
    case 'callout': {
      const emoji = node.attrs?.emoji ?? '💡';
      const inner = (node.content ?? []).map((b) => blockToMd(b, depth)).join('\n\n');
      return (
        '> ' +
        emoji +
        ' ' +
        inner
          .split('\n')
          .map((l) => (l ? l : '') )
          .join('\n> ')
      );
    }
    case 'codeBlock': {
      const lang = node.attrs?.language || '';
      const code = (node.content ?? []).map((t) => t.text ?? '').join('');
      return '```' + lang + '\n' + code + '\n```';
    }
    case 'image': {
      const src = node.attrs?.src ?? '';
      const alt = node.attrs?.alt ?? '';
      const title = node.attrs?.title;
      return title ? `![${alt}](${src} "${title}")` : `![${alt}](${src})`;
    }
    case 'horizontalRule':
      return '---';
    case 'table': {
      const rows = node.content ?? [];
      if (!rows.length) return '';
      const renderRow = (r: TiptapNode) =>
        '| ' + (r.content ?? []).map((c) => inlineToMd(c).replace(/\n/g, ' ')).join(' | ') + ' |';
      const header = renderRow(rows[0]);
      const sep = '| ' + rows[0].content!.map(() => '---').join(' | ') + ' |';
      const body = rows.slice(1).map(renderRow).join('\n');
      return [header, sep, body].filter(Boolean).join('\n');
    }
    default:
      // 未知块：递归取文本
      if (node.content) return node.content.map((c) => blockToMd(c, depth)).join('\n\n');
      if (node.text) return node.text;
      return '';
  }
}

export function tiptapToMarkdown(doc: TiptapNode | null | undefined): string {
  if (!doc || !doc.content) return '';
  const blocks = doc.content
    .map((b) => blockToMd(b))
    .filter((s) => s !== '' || true);
  // 块之间用空行分隔；代码块/列表内部已自带换行
  let md = '';
  let prev = '';
  for (const b of blocks) {
    md += (md ? '\n\n' : '') + b;
    prev = b;
  }
  return md.trim() + '\n';
}

/* ---------------- Markdown -> tiptap JSON ---------------- */

function parseInline(md: string): TiptapNode[] {
  const nodes: TiptapNode[] = [];
  let i = 0;
  let buf = '';
  const flush = () => {
    if (buf) {
      nodes.push({ type: 'text', text: buf });
      buf = '';
    }
  };
  while (i < md.length) {
    const rest = md.slice(i);
    // 链接 [text](url "title")
    const link = rest.match(/^\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/);
    if (link) {
      flush();
      nodes.push({
        type: 'text',
        text: link[1],
        marks: [{ type: 'link', attrs: { href: link[2], title: link[3] || undefined } }],
      });
      i += link[0].length;
      continue;
    }
    // 图片 ![alt](url)
    const img = rest.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/);
    if (img) {
      flush();
      nodes.push({
        type: 'image',
        attrs: { src: img[2], alt: img[1] || '', title: img[3] || undefined },
      });
      i += img[0].length;
      continue;
    }
    // 行内代码 `code`
    const code = rest.match(/^`([^`]+)`/);
    if (code) {
      flush();
      nodes.push({ type: 'text', text: code[1], marks: [{ type: 'code' }] });
      i += code[0].length;
      continue;
    }
    // 粗体 **x** 或 __x__
    const bold = rest.match(/^\*\*([^*]+)\*\*/) || rest.match(/^__([^_]+)__/);
    if (bold) {
      flush();
      nodes.push({ type: 'text', text: bold[1], marks: [{ type: 'bold' }] });
      i += bold[0].length;
      continue;
    }
    // 斜体 *x* 或 _x_
    const ital = rest.match(/^\*([^*]+)\*/) || rest.match(/^_([^_]+)_/);
    if (ital) {
      flush();
      nodes.push({ type: 'text', text: ital[1], marks: [{ type: 'italic' }] });
      i += ital[0].length;
      continue;
    }
    // 删除线 ~~x~~
    const strike = rest.match(/^~~([^~]+)~~/);
    if (strike) {
      flush();
      nodes.push({ type: 'text', text: strike[1], marks: [{ type: 'strike' }] });
      i += strike[0].length;
      continue;
    }
    buf += md[i];
    i++;
  }
  flush();
  return nodes.length ? nodes : [{ type: 'text', text: '' }];
}

function isTableSep(line: string): boolean {
  return /^\s*\|?[\s:|-]+\|?\s*$/.test(line) && line.includes('-');
}

export function markdownToTiptap(md: string): TiptapNode {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const content: TiptapNode[] = [];
  let i = 0;

  const pushPara = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    content.push({ type: 'paragraph', content: parseInline(trimmed) });
  };

  while (i < lines.length) {
    const line = lines[i];

    // 代码块
    const fence = line.match(/^```(\w*)\s*$/);
    if (fence) {
      const lang = fence[1];
      const buf: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) {
        buf.push(lines[i]);
        i++;
      }
      i++; // 跳过结束 ```
      content.push({
        type: 'codeBlock',
        attrs: { language: lang },
        content: [{ type: 'text', text: buf.join('\n') }],
      });
      continue;
    }

    // 标题
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      content.push({
        type: 'heading',
        attrs: { level: h[1].length },
        content: parseInline(h[2].trim()),
      });
      i++;
      continue;
    }

    // 分隔线
    if (/^(\s*[-*_]\s*){3,}$/.test(line) && !/^\s*[-*]\s+/.test(line)) {
      content.push({ type: 'horizontalRule' });
      i++;
      continue;
    }

    // 引用
    if (/^>\s?/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        buf.push(lines[i].replace(/^>\s?/, ''));
        i++;
      }
      // 简单起见：整段作为引用（callout 的 emoji 前缀会被当作普通文本）
      const callout = buf[0]?.match(/^(\p{Emoji})\s+(.*)$/u);
      if (callout && buf.length === 1) {
        content.push({
          type: 'callout',
          attrs: { emoji: callout[1] },
          content: parseInline(callout[2]),
        });
      } else {
        content.push({
          type: 'blockquote',
          content: [
            { type: 'paragraph', content: parseInline(buf.join(' ')) },
          ],
        });
      }
      continue;
    }

    // 表格（当前行含 | 且下一行是分隔行）
    if (line.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      const headerCells = splitTableRow(line);
      const header = {
        type: 'tableRow',
        content: headerCells.map((c) => ({
          type: 'tableHeader',
          content: parseInline(c.trim()),
        })),
      };
      i += 2; // 跳过表头与分隔行
      const rows: TiptapNode[] = [header];
      while (i < lines.length && lines[i].includes('|') && !isTableSep(lines[i])) {
        const cells = splitTableRow(lines[i]);
        rows.push({
          type: 'tableRow',
          content: cells.map((c) => ({
            type: 'tableCell',
            content: parseInline(c.trim()),
          })),
        });
        i++;
      }
      content.push({ type: 'table', content: rows });
      continue;
    }

    // 任务列表 - [ ] / [x]
    const task = line.match(/^\s*[-*]\s+\[([ xX])\]\s+(.*)$/);
    if (task) {
      const item: TiptapNode = {
        type: 'taskItem',
        attrs: { checked: task[1].toLowerCase() === 'x' },
        content: [{ type: 'paragraph', content: parseInline(task[2].trim()) }],
      };
      const items: TiptapNode[] = [item];
      i++;
      while (i < lines.length && /^\s*[-*]\s+\[([ xX])\]\s+/.test(lines[i])) {
        const m = lines[i].match(/^\s*[-*]\s+\[([ xX])\]\s+(.*)$/)!;
        items.push({
          type: 'taskItem',
          attrs: { checked: m[1].toLowerCase() === 'x' },
          content: [{ type: 'paragraph', content: parseInline(m[2].trim()) }],
        });
        i++;
      }
      content.push({ type: 'taskList', content: items });
      continue;
    }

    // 无序列表
    const ul = line.match(/^\s*[-*+]\s+(.*)$/);
    if (ul) {
      const item: TiptapNode = {
        type: 'listItem',
        content: [{ type: 'paragraph', content: parseInline(ul[1].trim()) }],
      };
      const items: TiptapNode[] = [item];
      i++;
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i]) && !/^\s*[-*+]\s+\[/.test(lines[i])) {
        const m = lines[i].match(/^\s*[-*+]\s+(.*)$/)!;
        items.push({
          type: 'listItem',
          content: [{ type: 'paragraph', content: parseInline(m[1].trim()) }],
        });
        i++;
      }
      content.push({ type: 'bulletList', content: items });
      continue;
    }

    // 有序列表
    const ol = line.match(/^\s*\d+\.\s+(.*)$/);
    if (ol) {
      const item: TiptapNode = {
        type: 'listItem',
        content: [{ type: 'paragraph', content: parseInline(ol[1].trim()) }],
      };
      const items: TiptapNode[] = [item];
      i++;
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        const m = lines[i].match(/^\s*\d+\.\s+(.*)$/)!;
        items.push({
          type: 'listItem',
          content: [{ type: 'paragraph', content: parseInline(m[1].trim()) }],
        });
        i++;
      }
      content.push({ type: 'orderedList', content: items });
      continue;
    }

    // 普通段落：聚合连续非空、非特殊行
    if (line.trim() === '') {
      i++;
      continue;
    }
    const paraBuf: string[] = [line];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(#{1,6}\s|>\s?|```|\s*[-*+]\s+|\s*\d+\.\s+|\s*[-*]\s+\[)/.test(lines[i]) &&
      !(lines[i].includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1]))
    ) {
      paraBuf.push(lines[i]);
      i++;
    }
    pushPara(paraBuf.join(' '));
  }

  if (!content.length) content.push({ type: 'paragraph' });
  return { type: 'doc', content };
}

function splitTableRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|')) s = s.slice(0, -1);
  return s.split('|');
}
