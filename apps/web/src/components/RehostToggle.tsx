'use client';

import { useEffect, useState } from 'react';
import { DEFAULT_REHOST, getRehostPref, setRehostPref } from '@/lib/prefs';

export default function RehostToggle({ className }: { className?: string }) {
  // 先用部署默认值渲染，挂载后再读取真实偏好，避免 SSR hydration 不一致
  const [on, setOn] = useState(DEFAULT_REHOST === 'on');
  useEffect(() => {
    setOn(getRehostPref() === 'on');
  }, []);

  return (
    <label
      className={className || 'rehost-toggle'}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13, cursor: 'pointer', userSelect: 'none' }}
      title="粘贴/拖拽或导入时，是否把外链图片与 Word 内嵌图片转存到本存储（取消则保留原始外链/内嵌）"
    >
      <input
        type="checkbox"
        checked={on}
        onChange={(e) => {
          const v = e.target.checked;
          setOn(v);
          setRehostPref(v ? 'on' : 'off');
        }}
      />
      转存图片
    </label>
  );
}
