'use client';

import { useState } from 'react';
import { api } from '@/lib/api';

export default function CreateSpaceDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (id: string) => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (!name.trim()) {
      setError('请填写空间名称');
      return;
    }
    setBusy(true);
    setError('');
    try {
      // 创建时仅填名称与项目描述；成员与「允许分享」开关在空间设置中配置
      const space = await api.createSpace({
        name: name.trim(),
        description: description.trim() || undefined,
      });
      onCreated(space.id);
    } catch (e: any) {
      setError(e?.message || '创建失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal create-space-modal" onClick={(e) => e.stopPropagation()}>
        <h3>新建空间</h3>

        <label className="cs-label">空间名称</label>
        <input
          className="input"
          value={name}
          placeholder="例如：产品团队"
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />

        <label className="cs-label">项目描述</label>
        <textarea
          className="input"
          rows={3}
          value={description}
          placeholder="这个空间用来做什么？（可选）"
          onChange={(e) => setDescription(e.target.value)}
        />

        {error && <div className="cs-error">{error}</div>}

        <div className="modal-actions">
          <button className="btn" onClick={onClose} disabled={busy}>
            取消
          </button>
          <button className="btn btn-primary" onClick={submit} disabled={busy}>
            {busy ? '创建中…' : '创建空间'}
          </button>
        </div>
      </div>
    </div>
  );
}
