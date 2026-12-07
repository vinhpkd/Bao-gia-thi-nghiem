import { supabaseServer } from '@/lib/supabase/server';
import { tongBaoGia } from '@/lib/pricing';

export type KhachHang = { ten: string; dia_chi: string | null; ma_so_thue: string | null; nguoi_lien_he: string | null; email: string | null; dien_thoai: string | null };

export async function taiBaoGia(id: string) {
  const sb = await supabaseServer();
  const [{ data: b }, { data: dong }, { data: ls }] = await Promise.all([
    sb.from('bao_gia').select('*, cong_ty_kh(ten, dia_chi, ma_so_thue, nguoi_lien_he, email, dien_thoai), bang_gia(ten, khu_vuc)').eq('id', id).maybeSingle(),
    sb.from('bao_gia_dong').select('*').eq('bao_gia_id', id).order('stt'),
    sb.from('bao_gia_lich_su').select('hanh_dong, noi_dung, luc').eq('bao_gia_id', id).order('luc', { ascending: false }),
  ]);
  if (!b) return null;
  const lines = (dong ?? []).map((d) => ({ ...d, so_luong: Number(d.so_luong), he_so: Number(d.he_so), don_gia: Number(d.don_gia) }));
  return {
    b,
    kh: b.cong_ty_kh as KhachHang,
    bangGia: b.bang_gia as { ten: string; khu_vuc: string } | null,
    dong: lines,
    lichSu: ls ?? [],
    tong: tongBaoGia(lines, Number(b.chi_phi_di_lai), Number(b.ty_le_vat)),
  };
}
