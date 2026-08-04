'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';

export default function RootPage() {
  const { token, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!token) {
      router.replace('/login');
    } else {
      router.replace('/home');
    }
  }, [token, loading, router]);

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <p className="sub">正在跳转…</p>
      </div>
    </div>
  );
}
