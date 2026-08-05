declare module 'html-to-docx' {
  interface HTMLToDOCXOptions {
    title?: string;
    fontSize?: string;
    font?: string;
    orientation?: 'portrait' | 'landscape';
    pageSize?: string;
    margins?: {
      top?: number;
      right?: number;
      bottom?: number;
      left?: number;
    };
    [key: string]: any;
  }
  /**
   * 在浏览器环境中返回 ArrayBuffer，可直接用于构造 Blob 下载 .docx。
   */
  function HTMLToDOCX(
    html: string,
    headerHtml?: string | null,
    options?: HTMLToDOCXOptions,
  ): Promise<ArrayBuffer>;
  export default HTMLToDOCX;
}
