'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from './AuthProvider';
import Avatar from './Avatar';
import { api } from '@/lib/api';

const REPO_URL = 'https://github.com/M635/repplt-doc';

export default function UserMenu() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [version, setVersion] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  useEffect(() => {
    let alive = true;
    api
      .getVersion()
      .then((d) => {
        if (alive) setVersion(d.version);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!user) return null;

  const onLogout = () => {
    logout();
    router.replace('/login');
  };

  return (
    <div className="user-menu" ref={ref}>
      <button
        className="user-menu-trigger"
        onClick={() => setOpen((v) => !v)}
        aria-label="用户菜单"
      >
        <Avatar name={user.name} size={32} />
      </button>
      {open && (
        <div className="user-menu-pop">
          <div className="user-menu-head">
            <Avatar name={user.name} size={40} />
            <div className="user-menu-meta">
              <div className="user-menu-name">{user.name}</div>
              <div className="user-menu-email">{user.email}</div>
            </div>
          </div>
          <button
            className="user-menu-item"
            onClick={() => {
              setOpen(false);
              router.push('/settings');
            }}
          >
            ⚙️ 个人设置
          </button>
          <a
            className="user-menu-item user-menu-version"
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
          >
            🏷 版本 v{version ?? '—'}
          </a>
          <button className="user-menu-item" onClick={onLogout}>
            🚪 退出登录
          </button>
        </div>
      )}
    </div>
  );
}
