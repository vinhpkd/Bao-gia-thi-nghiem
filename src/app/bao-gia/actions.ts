'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';

const s = (f: FormData, k: string) => String(f.get(k) ?? '').trim();

export async function taoBaoGia(f: FormData) {
  const sb = await supabaseServer();
  const nam = new Date().getFullYear();
  const { count } = await sb.from('bao_gia').select('id', { count: 'exact', head: true }).like('so', `BG-${nam}-%`);
  const so = `BG-${nam}-${String((count ?? 0) + 1).padStart(4, '0')}`;
  const { data: bg } = await sb.from('bang_gia').select('ty_le_vat').eq('id', s(f, 'bang_gia_id')).single();
  const { data, error } = await sb
    .from('bao_gia')
    .insert({ so, cong_ty_kh_id: s(f, 'cong_ty_kh_id'), bang_gia_id: s(f, 'bang_gia_id'), tieu_de: s(f, 'tieu_de') || null, ty_le_vat: bg?.ty_le_vat ?? 8 })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  await sb.from('bao_gia_lich_su').insert({ bao_gia_id: data.id, hanh_dong: 'tao', noi_dung: so });
  const mau = s(f, 'mau_id');
  if (mau) {
    const { data: m } = await sb.from('mau_bao_gia').select('dong').eq('id', mau).single();
    for (const d of (m?.dong ?? []) as { dinh_muc_ma: string; so_luong?: number; he_so?: number }[])
      await themDongMa(data.id, d.dinh_muc_ma, d.so_luong ?? 1, d.he_so ?? 1);
  }
  redirect(`/bao-gia/${data.id}`);
}

async function themDongMa(id: string, ma: string, soLuong = 1, heSo = 1) {
  const sb = await supabaseServer();
  const { data: bg } = await sb.from('bao_gia').select('bang_gia_id').eq('id', id).single();
  const [{ data: dm }, { data: gia }, { data: dong }] = await Promise.all([
    sb.from('dinh_muc').select('ma, ten, dvt').eq('ma', ma).single(),
    sb.from('v_don_gia').select('don_gia').eq('bang_gia_id', bg!.bang_gia_id).eq('dinh_muc_ma', ma).maybeSingle(),
    sb.from('bao_gia_dong').select('stt').eq('bao_gia_id', id).order('stt', { ascending: false }).limit(1),
  ]);
  if (!dm) throw new Error(`Không có mã định mức ${ma}`);
  const { error } = await sb.from('bao_gia_dong').insert({
    bao_gia_id: id, stt: (dong?.[0]?.stt ?? 0) + 1, dinh_muc_ma: dm.ma, dien_giai: dm.ten, dvt: dm.dvt,
    so_luong: soLuong, he_so: heSo, don_gia: Number(gia?.don_gia ?? 0),
  });
  if (error) throw new Error(error.message);
}

export async function themDong(f: FormData) {
  const id = s(f, 'id');
  await themDongMa(id, s(f, 'ma').split(' ')[0].toUpperCase());
  revalidatePath(`/bao-gia/${id}`);
}

export async function suaDong(f: FormData) {
  const sb = await supabaseServer();
  const id = s(f, 'id');
  await sb.from('bao_gia_dong').update({
    so_luong: Number(s(f, 'so_luong')) || 0, he_so: Number(s(f, 'he_so')) || 1, dien_giai: s(f, 'dien_giai'),
  }).eq('id', s(f, 'dong_id'));
  revalidatePath(`/bao-gia/${id}`);
}

export async function xoaDong(f: FormData) {
  const sb = await supabaseServer();
  await sb.from('bao_gia_dong').delete().eq('id', s(f, 'dong_id'));
  revalidatePath(`/bao-gia/${s(f, 'id')}`);
}

export async function suaThongTin(f: FormData) {
  const sb = await supabaseServer();
  const id = s(f, 'id');
  await sb.from('bao_gia').update({
    tieu_de: s(f, 'tieu_de') || null, cong_trinh: s(f, 'cong_trinh') || null, ghi_chu: s(f, 'ghi_chu') || null,
    chi_phi_di_lai: Number(s(f, 'chi_phi_di_lai')) || 0, hieu_luc_ngay: Number(s(f, 'hieu_luc_ngay')) || 30, updated_at: new Date().toISOString(),
  }).eq('id', id);
  await sb.from('bao_gia_lich_su').insert({ bao_gia_id: id, hanh_dong: 'sua' });
  revalidatePath(`/bao-gia/${id}`);
}

export async function chuyenTrangThai(f: FormData) {
  const sb = await supabaseServer();
  const id = s(f, 'id');
  const { error } = await sb.rpc('chuyen_trang_thai', { p_id: id, p_den: s(f, 'den'), p_ghi_chu: s(f, 'ghi_chu') || null });
  if (error) throw new Error(error.message);
  revalidatePath(`/bao-gia/${id}`);
}

export async function luuMau(f: FormData) {
  const sb = await supabaseServer();
  const id = s(f, 'id');
  const [{ data: b }, { data: dong }] = await Promise.all([
    sb.from('bao_gia').select('cong_ty_kh_id').eq('id', id).single(),
    sb.from('bao_gia_dong').select('dinh_muc_ma, dien_giai, so_luong, he_so').eq('bao_gia_id', id).order('stt'),
  ]);
  await sb.from('mau_bao_gia').insert({ cong_ty_kh_id: b?.cong_ty_kh_id, ten: s(f, 'ten') || 'Mẫu báo giá', dong: dong ?? [] });
  revalidatePath(`/bao-gia/${id}`);
}
