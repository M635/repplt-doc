'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { SpaceRole } from '@/lib/types';

export default function InviteMemberDialog({
  spaceId,
  onClose,
  onInvited,
}: {
  spaceId: string;
  onClose: () => void;
  onInvited: () => void;
}) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<SpaceRole>('EDITOR');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const onAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api.addMember(spaceId, email.trim(), role);
      onInvited();
    } catch (err: any) {
      setError(err?.message || '邀请失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>邀请成员</h3>
          <button className="modal-close" onClick={onClose} aria-label="关闭">
            ×
          </button>
        </div>
        <p className="invite-hint">填写已注册用户的邮箱，将其加入本空间。</p>
        <form onSubmit={onAdd}>
          <input
            className="input"
            placeholder="member@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
          />
          <select
            className="input"
            style={{ marginTop: 10 }}
            value={role}
            onChange={(e) => setRole(e.target.value as SpaceRole)}
          >
            <option value="ADMIN">管理员</option>
            <option value="EDITOR">可编辑</option>
            <option value="VIEWER">只读</option>
          </select>
          {error && <div className="form-error">{error}</div>}
          <div className="modal-actions">
            <button className="btn" type="button" onClick={onClose}>
              取消
            </button>
            <button className="btn btn-primary" type="submit" disabled={busy}>
              {busy ? '邀请中…' : '邀请'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
