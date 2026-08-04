'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from './AuthProvider';
import Avatar from './Avatar';

export default function UserMenu() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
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
          <button className="user-menu-item" onClick={onLogout}>
            🚪 退出登录
          </button>
        </div>
      )}
    </div>
  );
}
