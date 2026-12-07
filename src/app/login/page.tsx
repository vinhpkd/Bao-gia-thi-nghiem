import { redirect } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';

async function dangNhap(formData: FormData) {
  'use server';
  const sb = await supabaseServer();
  const { error } = await sb.auth.signInWithPassword({
    email: String(formData.get('email')),
    password: String(formData.get('password')),
  });
  if (error) redirect('/login?loi=1');
  redirect('/');
}

export default async function Login({ searchParams }: { searchParams: Promise<{ loi?: string }> }) {
  const { loi } = await searchParams;
  return (
    <section className="card" style={{ maxWidth: 420, margin: '40px auto' }}>
      <h1>Đăng nhập</h1>
      <p className="mut">Tài khoản do quản trị viên NPSC cấp. Khách hàng dùng tài khoản được gửi kèm báo giá.</p>
      {loi && <p className="err">Email hoặc mật khẩu không đúng.</p>}
      <form action={dangNhap} style={{ display: 'grid', gap: 10 }}>
        <input name="email" type="email" placeholder="Email" required autoComplete="email" />
        <input name="password" type="password" placeholder="Mật khẩu" required autoComplete="current-password" />
        <button className="btn p">Đăng nhập</button>
      </form>
    </section>
  );
}
