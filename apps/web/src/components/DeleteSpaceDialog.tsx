'use client';

import { useState } from 'react';
import { useWorkspace } from '@/components/WorkspaceProvider';

export default function DeleteSpaceDialog({
  spaceId,
  spaceName,
  onClose,
  onDeleted,
}: {
  spaceId: string;
  spaceName: string;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { deleteSpace } = useWorkspace();
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const matched = confirmText.trim() === spaceName;

  const onDelete = async () => {
    if (!matched) return;
    setBusy(true);
    setErr('');
    try {
      await deleteSpace(spaceId);
      onDeleted();
    } catch (e: any) {
      setErr(e?.message || '删除失败');
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>删除空间</h3>
          <button className="modal-close" onClick={onClose} aria-label="关闭">
            ×
          </button>
        </div>
        <p className="settings-desc">
          删除空间会一并永久删除其中的全部页面，且无法恢复。请谨慎操作。
        </p>
        <p style={{ color: 'var(--danger)', fontSize: 13, margin: '0 0 10px' }}>
          请输入空间名称「{spaceName}」以确认删除：
        </p>
        <input
          className="input"
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          placeholder={spaceName}
          autoFocus
        />
        {err && <div className="form-error">{err}</div>}
        <div className="modal-actions">
          <button className="btn" type="button" onClick={onClose}>
            取消
          </button>
          <button
            className="btn btn-danger"
            type="button"
            onClick={onDelete}
            disabled={!matched || busy}
          >
            {busy ? '删除中…' : '确认删除'}
          </button>
        </div>
      </div>
    </div>
  );
}
