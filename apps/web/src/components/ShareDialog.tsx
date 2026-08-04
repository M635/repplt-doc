'use client';

import { useEffect, useState } from 'react';
import { api, API_BASE } from '@/lib/api';

export default function ShareDialog({
  pageId,
  pageTitle,
  onClose,
  onToast,
}: {
  pageId: string;
  pageTitle: string;
  onClose: () => void;
  onToast: (msg: string) => void;
}) {
  const [status, setStatus] = useState<{
    enabled: boolean;
    token: string | null;
    allowEditing: boolean;
  } | null>(null);
  const [allowEditing, setAllowEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .shareStatus(pageId)
      .then((s) => {
        setStatus(s);
        setAllowEditing(s.allowEditing);
      })
      .catch(() => setStatus({ enabled: false, token: null, allowEditing: false }));
  }, [pageId]);

  const shareUrl = (token: string) =>
    `${typeof window !== 'undefined' ? window.location.origin : API_BASE}/share/${token}`;

  const enable = async () => {
    setBusy(true);
    try {
      const res = await api.shareEnable(pageId, allowEditing);
      setStatus({ enabled: true, token: res.token, allowEditing: res.allowEditing });
      onToast('已生成分享链接');
    } finally {
      setBusy(false);
    }
  };

  const update = async () => {
    if (!status?.enabled) return;
    setBusy(true);
    try {
      const res = await api.shareEnable(pageId, allowEditing);
      setStatus({ enabled: true, token: res.token, allowEditing: res.allowEditing });
      onToast('已更新分享设置');
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    try {
      await api.shareDisable(pageId);
      setStatus({ enabled: false, token: null, allowEditing: false });
      onToast('已撤销分享');
    } finally {
      setBusy(false);
    }
  };

  const copy = () => {
    if (!status?.token) return;
    navigator.clipboard?.writeText(shareUrl(status.token));
    onToast('链接已复制');
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>分享「{pageTitle || '未命名页面'}」</h3>

        <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}>
          <input
            type="checkbox"
            checked={allowEditing}
            onChange={(e) => setAllowEditing(e.target.checked)}
          />
          允许通过链接编辑（公开，无需登录）
        </label>

        {status?.enabled && status.token ? (
          <>
            <div className="share-link">
              <input className="input" readOnly value={shareUrl(status.token)} />
              <button className="btn" onClick={copy}>
                复制
              </button>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="btn" onClick={update} disabled={busy}>
                更新
              </button>
              <button className="btn btn-danger" onClick={disable} disabled={busy}>
                撤销分享
              </button>
            </div>
          </>
        ) : (
          <button
            className="btn btn-primary"
            style={{ marginTop: 12 }}
            onClick={enable}
            disabled={busy}
          >
            生成分享链接
          </button>
        )}
      </div>
    </div>
  );
}
