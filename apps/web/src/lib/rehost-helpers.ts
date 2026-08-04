// 图片转存相关的共享判断/转换助手（粘贴与导入共用，避免重复实现）

function mimeToExt(mime: string): string {
  const map: Record<string, string> = {
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/gif': '.gif',
    'image/webp': '.webp',
    'image/bmp': '.bmp',
    'image/svg+xml': '.svg',
    'image/x-icon': '.ico',
  };
  return map[mime] || '';
}

/** 是否为需要转存的外链图片（排除本站点相对/绝对地址、data: 内嵌等） */
export function isExternalSrc(src: string): boolean {
  if (!src) return false;
  if (src.startsWith('data:')) return false;
  if (src.startsWith('/') || src.startsWith('#')) return false;
  if (src.startsWith('http://') || src.startsWith('https://')) {
    try {
      return new URL(src).host !== window.location.host;
    } catch {
      return true;
    }
  }
  return false;
}

/** 是否为内嵌（data:）图片，需要上传到本存储以减小文档体积 */
export function isDataUri(src: string): boolean {
  return !!src && src.startsWith('data:');
}

/** 把 data: URI 转换成可用于上传的 File */
export function dataUriToFile(dataUri: string, name = 'embedded'): File {
  const m = /^data:([^;,]+)(;base64)?,(.*)$/s.exec(dataUri);
  const mime = m ? m[1] : 'image/png';
  const isB64 = !!(m && m[2]);
  const data = m ? m[3] : '';
  const bytes = isB64
    ? Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
    : new TextEncoder().encode(decodeURIComponent(data));
  const ext = mimeToExt(mime) || '.bin';
  return new File([bytes], name + ext, { type: mime });
}
