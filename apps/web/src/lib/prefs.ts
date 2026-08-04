// 外链图片转存偏好（粘贴/拖拽与导入时是否把外链图片转存到本存储）
const KEY = 'repplt_rehost_images';

// 默认开关状态：'on' = 自动转存外链图片到本存储；'off' = 保留原始外链。
// 这是“部署级默认值”，用户首次未手动切换时采用；之后以 localStorage 中的用户选择为准。
export const DEFAULT_REHOST: RehostPref = 'on';

export type RehostPref = 'on' | 'off';

export function getRehostPref(): RehostPref {
  if (typeof window === 'undefined') return DEFAULT_REHOST;
  try {
    return (localStorage.getItem(KEY) as RehostPref) || DEFAULT_REHOST;
  } catch {
    return DEFAULT_REHOST;
  }
}

export function setRehostPref(v: RehostPref) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(KEY, v);
  } catch {
    /* ignore */
  }
}

export const rehostEnabled = () => getRehostPref() === 'on';
