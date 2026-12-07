import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import './globals.css';
import { nguoiDung, laNoiBo, duocLapBaoGia } from '@/lib/supabase/server';

export const metadata: Metadata = {
  title: 'Báo giá Thí nghiệm NPSC',
  description: 'Tra cứu định mức thí nghiệm TT 05/2023/TT-BCT, quản lý đơn giá và báo giá',
  manifest: '/manifest.webmanifest',
};
export const viewport: Viewport = { themeColor: '#20398b', width: 'device-width', initialScale: 1 };

const TEN_VAI_TRO = { admin: 'Admin', nhan_vien: 'Nhân viên báo giá', chi_xem: 'Chỉ xem', khach_hang: 'Khách hàng' };

async function DieuHuong() {
  const { user, profile } = await nguoiDung();
  if (!user) return null;
  const vt = profile?.vai_tro;
  return (
    <>
      <nav>
        {laNoiBo(vt) && <Link href="/dinh-muc">Tra cứu định mức</Link>}
        <Link href="/bao-gia">Báo giá</Link>
        {laNoiBo(vt) && <Link href="/don-gia">Đơn giá</Link>}
        {duocLapBaoGia(vt) && <Link href="/khach-hang">Khách hàng</Link>}
      </nav>
      <form className="me" action="/auth/dang-xuat" method="post">
        {profile?.ho_ten ?? user.email} · {vt ? TEN_VAI_TRO[vt] : ''}{' '}
        <button className="btn" style={{ padding: '2px 8px', marginLeft: 6 }}>Đăng xuất</button>
      </form>
    </>
  );
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>
        <header className="top">
          <div className="in">
            <Link href="/">
              <img src="/logo_npsc.png" alt="EVNNPC - Công ty Dịch vụ Điện lực miền Bắc" />
            </Link>
            <Suspense>
              <DieuHuong />
            </Suspense>
          </div>
        </header>
        <main>
          <Suspense fallback={<p className="mut">Đang tải…</p>}>{children}</Suspense>
        </main>
      </body>
    </html>
  );
}
