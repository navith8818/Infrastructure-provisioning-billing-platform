import type { Metadata } from 'next';
import './globals.css';
import { AdminAuthProvider } from '@/context/AdminAuthContext';
import { AdminAuthGuard } from '@/components/auth/AdminAuthGuard';
import { GlobalServerStatusPopup } from '@/components/layout/GlobalServerStatusPopup';
import { AdminLayout } from '@/components/layout/AdminLayout';

export const metadata: Metadata = {
  title: 'Server Salad Cloud Services | Administration Portal',
  description: 'Internal operations, infrastructure allocation, billing & support administration platform.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
    return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-[#f8f9fa] text-[#111827]">
        <AdminAuthProvider>
          <AdminAuthGuard>
            <AdminLayout>
              <GlobalServerStatusPopup />
              {children}
            </AdminLayout>
          </AdminAuthGuard>
        </AdminAuthProvider>
      </body>
    </html>
  );
}