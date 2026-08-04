import './globals.css';
import { ReactNode } from 'react';
import { AuthProvider } from '@/components/AuthProvider';

export const metadata = {
  title: 'repplt-doc',
  description: 'repplt-doc 协作 Wiki',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
