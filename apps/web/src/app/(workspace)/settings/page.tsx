'use client';

import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';

export default function SettingsHub() {
  const router = useRouter();
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  return (
    <div className="page">
      <h1 className="page-title">设置</h1>
      <p className="page-desc">选择要管理的项目。</p>

      <div className="settings-nav">
        <button
          className="settings-nav-item"
          onClick={() => router.push('/settings/profile')}
        >
          <span className="sn-ico">👤</span>
          <span className="sn-text">
            <span className="sn-title">个人设置</span>
            <span className="sn-sub">昵称、密码等账户信息</span>
          </span>
          <span className="sn-arrow">›</span>
        </button>

        {isAdmin && (
          <button
            className="settings-nav-item"
            onClick={() => router.push('/users')}
          >
            <span className="sn-ico">👥</span>
            <span className="sn-text">
              <span className="sn-title">用户管理</span>
              <span className="sn-sub">查看与设置全部用户</span>
            </span>
            <span className="sn-arrow">›</span>
          </button>
        )}

        {isAdmin && (
          <button
            className="settings-nav-item"
            onClick={() => router.push('/groups')}
          >
            <span className="sn-ico">🧑‍🤝‍🧑</span>
            <span className="sn-text">
              <span className="sn-title">用户组管理</span>
              <span className="sn-sub">管理用户组与空间权限</span>
            </span>
            <span className="sn-arrow">›</span>
          </button>
        )}
      </div>
    </div>
  );
}
