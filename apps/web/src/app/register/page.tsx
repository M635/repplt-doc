'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import Link from 'next/link';

export default function RegisterPage() {
  const { register, token, loading } = useAuth();
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && token) router.replace('/home');
  }, [token, loading, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await register(email, name, password);
      router.replace('/home');
    } catch (err: any) {
      setError(err?.message || '注册失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-wrap">
      <form className="auth-card" onSubmit={submit}>
        <h1>注册</h1>
        <p className="sub">创建你的 Wiki 账号</p>
        {error && <div className="error">{error}</div>}
        <div className="field">
          <input
            className="input"
            placeholder="昵称"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <input
            className="input"
            placeholder="邮箱"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <input
            className="input"
            placeholder="密码（至少 6 位）"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <button
          className="btn btn-primary"
          style={{ width: '100%', justifyContent: 'center' }}
          type="submit"
          disabled={busy}
        >
          {busy ? '注册中…' : '注册'}
        </button>
        <div className="foot">
          已有账号？<Link href="/login">登录</Link>
        </div>
      </form>
    </div>
  );
}
