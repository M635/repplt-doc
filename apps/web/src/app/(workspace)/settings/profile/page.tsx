'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { api } from '@/lib/api';
import Avatar from '@/components/Avatar';

export default function ProfileSettingsPage() {
  const { user, refresh } = useAuth();
  const router = useRouter();
  const [name, setName] = useState(user?.name || '');
  const [nameBusy, setNameBusy] = useState(false);
  const [nameMsg, setNameMsg] = useState('');

  const [curPw, setCurPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState('');

  if (!user) return null;

  const saveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setNameMsg('');
    if (!name.trim()) {
      setNameMsg('昵称不能为空');
      return;
    }
    setNameBusy(true);
    try {
      await api.updateMe(name.trim());
      await refresh();
      setNameMsg('已保存');
    } catch (err: any) {
      setNameMsg(err?.message || '保存失败');
    } finally {
      setNameBusy(false);
    }
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg('');
    if (newPw.length < 6) {
      setPwMsg('新密码至少 6 位');
      return;
    }
    if (newPw !== confirmPw) {
      setPwMsg('两次输入的新密码不一致');
      return;
    }
    setPwBusy(true);
    try {
      await api.changePassword(curPw, newPw);
      setPwMsg('密码已更新');
      setCurPw('');
      setNewPw('');
      setConfirmPw('');
    } catch (err: any) {
      setPwMsg(err?.message || '修改失败');
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <div className="page">
      <button className="back-link" onClick={() => router.push('/settings')}>
        ← 返回设置
      </button>

      <h1 className="page-title">个人设置</h1>

      <section className="card">
        <div className="settings-profile">
          <Avatar name={user.name} size={64} />
          <div>
            <div className="settings-name">{user.name}</div>
            <div className="settings-email">{user.email}</div>
          </div>
        </div>
      </section>

      <section className="card">
        <h2 className="card-title">基本资料</h2>
        <form onSubmit={saveName} className="settings-form">
          <label className="settings-label">昵称</label>
          <div className="settings-row">
            <input
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button
              className="btn btn-primary"
              type="submit"
              disabled={nameBusy}
            >
              保存
            </button>
          </div>
          <label className="settings-label">邮箱</label>
          <input className="input" value={user.email} disabled />
          {nameMsg && <div className="settings-msg">{nameMsg}</div>}
        </form>
      </section>

      <section className="card">
        <h2 className="card-title">修改密码</h2>
        <form onSubmit={savePassword} className="settings-form">
          <label className="settings-label">当前密码</label>
          <input
            className="input"
            type="password"
            value={curPw}
            onChange={(e) => setCurPw(e.target.value)}
          />
          <label className="settings-label">新密码</label>
          <input
            className="input"
            type="password"
            value={newPw}
            onChange={(e) => setNewPw(e.target.value)}
          />
          <label className="settings-label">确认新密码</label>
          <input
            className="input"
            type="password"
            value={confirmPw}
            onChange={(e) => setConfirmPw(e.target.value)}
          />
          <div className="settings-row" style={{ marginTop: 4 }}>
            <button
              className="btn btn-primary"
              type="submit"
              disabled={pwBusy}
            >
              更新密码
            </button>
          </div>
          {pwMsg && <div className="settings-msg">{pwMsg}</div>}
        </form>
      </section>
    </div>
  );
}
