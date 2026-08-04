import { api } from './api';
import { markdownToTiptap } from './markdown';
import { rehostEnabled } from './prefs';
import { editorExtensions } from './editor-extensions';
import { generateJSON } from '@tiptap/core';
import mammoth from 'mammoth';
import { isExternalSrc, isDataUri, dataUriToFile } from './rehost-helpers';

interface ImportedPage {
  title: string;
  content: any;
}

/**
 * 把 HTML 内嵌在段落（或其他内联容器）中的 <img> 提到段落之外，作为独立块级节点。
 * 编辑器 Image 扩展为块级节点，若 <img> 出现在段落内，ProseMirror 解析 HTML 时会
 * 直接丢弃该图片（Word/HTML 导入均可能遇到），故先做一次“提块”预处理。
 */
function liftImagesOutOfParagraphs(html: string): string {
  if (typeof document === 'undefined') return html;
  const container = document.createElement('div');
  container.innerHTML = html;
  const imgs = Array.from(container.querySelectorAll('img'));
  for (const img of imgs) {
    // 找到 img 在 container 下的“块级祖先”（container 的直接子节点）
    let block: HTMLElement | null = img.parentElement;
    while (block && block.parentElement !== container) block = block.parentElement;
    if (block && block.parentElement) {
      block.parentElement.insertBefore(img, block.nextSibling);
    }
  }
  return container.innerHTML;
}

/** 递归遍历 tiptap 文档，把外链/内嵌图片转存到本存储（就地改写 src） */
async function rehostDocImages(content: any, spaceId: string): Promise<void> {
  if (!rehostEnabled()) return; // 开关关闭时保留原样
  if (!content || !Array.isArray(content.content)) return;
  for (const node of content.content) {
    if (node && node.type === 'image' && node.attrs && node.attrs.src) {
      const src = node.attrs.src;
      try {
        if (isExternalSrc(src)) {
          const att = await api.importImageFromUrl(src, spaceId);
          if (att && att.url) node.attrs.src = att.url;
        } else if (isDataUri(src)) {
          // 内嵌 data: 图片上传到本存储，减小文档体积
          const att = await api.uploadAttachment(dataUriToFile(src), spaceId);
          if (att && att.url) node.attrs.src = att.url;
        }
      } catch {
        /* 转存失败则保留原样 */
      }
    }
    if (node && node.content) await rehostDocImages(node, spaceId);
  }
}

/** 解析导入文件：.docx 走 mammoth→HTML→tiptap；.md 走 Markdown；.json 支持单页或整空间导出格式
 * @param spaceId 可选，传入时 .docx 内嵌图片会直接上传到该空间存储（避免图片丢失）
 */
async function parseImportFile(file: File, spaceId?: string): Promise<ImportedPage[]> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.json')) {
    const data = JSON.parse(await file.text());
    if (Array.isArray(data.pages)) {
      // 整空间导出格式：逐个作为顶层页面导入
      return data.pages.map((p: any) => ({
        title: p.title || '未命名页面',
        content: p.content || { type: 'doc', content: [] },
      }));
    }
    if (data.content) {
      return [{ title: data.title || '未命名页面', content: data.content }];
    }
    throw new Error('无法识别的 JSON 结构');
  }

  if (lower.endsWith('.docx') || lower.endsWith('.docm')) {
    const buf = await file.arrayBuffer();
    // 关键修复：为 mammoth 显式配置 convertImage，在解析阶段就把 Word 内嵌图片
    // 直接上传到本存储，生成 <img src="附件URL">。这样图片不再依赖“默认 data: 内嵌 +
    // 块级图片提块”这条脆弱链路，避免部分文档结构下图片在解析阶段被丢弃（Word 导入图片丢失）。
    // 上传成功返回附件地址；失败则退回 data: 内嵌，保证图片始终不丢。
    const options: any = {};
    if (spaceId) {
      options.convertImage = (mammoth as any).images.imgElement(async (image: any) => {
        const b64 = await image.read('base64');
        const dataUri = `data:${image.contentType};base64,${b64}`;
        try {
          const att = await api.uploadAttachment(
            dataUriToFile(dataUri, image.fileName || 'image'),
            spaceId,
          );
          if (att && att.url) return { src: att.url };
        } catch {
          /* 上传失败则退回内嵌 data URI，图片不丢 */
        }
        return { src: dataUri };
      });
    }
    const { value: htmlRaw } = await mammoth.convertToHtml({ arrayBuffer: buf }, options);
    // mammoth 会把图片输出为 <img>，但常把它包在 <p> 内。本编辑器 Image 扩展为“块级”节点，
    // ProseMirror 解析时会丢弃“段落内的块级图片”，导致图片丢失。这里把 <img> 提到段落之外作为独立块。
    const html = liftImagesOutOfParagraphs(htmlRaw);
    const doc = generateJSON(html, editorExtensions);

    let title = file.name.replace(/\.(docx|docm)$/i, '') || '未命名页面';
    const firstHeading = (doc.content || []).find((b: any) => b.type === 'heading');
    if (firstHeading) {
      const t = (firstHeading.content || [])
        .map((n: any) => n.text || '')
        .join('');
      if (t) title = t;
    }
    return [{ title, content: doc }];
  }

  if (lower.endsWith('.doc')) {
    throw new Error('暂不支持旧版 .doc，请在 Word 中“另存为” .docx 后导入');
  }

  // 默认按 Markdown 处理
  const text = await file.text();
  const doc = markdownToTiptap(text);
  let title = file.name.replace(/\.(md|markdown)$/i, '') || '未命名页面';
  const firstHeading = (doc.content || []).find((b: any) => b.type === 'heading');
  if (firstHeading) {
    const t = (firstHeading.content || [])
      .map((n: any) => n.text || '')
      .join('');
    if (t) title = t;
  }
  return [{ title, content: doc }];
}

/** 把上传的文件作为新页面导入到指定空间（返回首个新建页面 id） */
export async function importFileToSpace(
  spaceId: string,
  file: File,
): Promise<string> {
  const pages = await parseImportFile(file, spaceId);
  let firstId = '';
  for (const p of pages) {
    const created = await api.createPage(spaceId, null, p.title);
    // 导入前先转存文档中的外链图片，避免依赖外部图床
    await rehostDocImages(p.content, spaceId);
    await api.updatePage(created.id, { title: p.title, content: p.content });
    if (!firstId) firstId = created.id;
  }
  return firstId;
}
