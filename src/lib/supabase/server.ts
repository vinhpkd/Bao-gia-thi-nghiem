import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function supabaseServer() {
  const store = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // gọi từ Server Component: phiên được làm mới trong proxy.ts
        }
      },
    },
  });
}

export type VaiTro = 'admin' | 'nhan_vien' | 'chi_xem' | 'khach_hang';

export async function nguoiDung() {
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  if (!data.user) return { sb, user: null, profile: null };
  const { data: profile } = await sb
    .from('profiles')
    .select('ho_ten, vai_tro, cong_ty_kh_id')
    .eq('id', data.user.id)
    .single<{ ho_ten: string | null; vai_tro: VaiTro; cong_ty_kh_id: string | null }>();
  return { sb, user: data.user, profile };
}

export const duocLapBaoGia = (v?: VaiTro) => v === 'admin' || v === 'nhan_vien';
export const laNoiBo = (v?: VaiTro) => v === 'admin' || v === 'nhan_vien' || v === 'chi_xem';
