'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';
import { donGiaChoBaoGia } from '@/lib/gia-bao-gia';
import { docFileGia } from '@/lib/doc-file-gia';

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
  redirect(`/bao-gia/${data.id}/don-gia?moi=1`);
}

async function themDongMa(id: string, ma: string, soLuong = 1, heSo = 1) {
  const sb = await supabaseServer();
  const [{ data: dm }, gia, { data: dong }] = await Promise.all([
    sb.from('dinh_muc').select('ma, ten, dvt').eq('ma', ma).single(),
    donGiaChoBaoGia(sb, id, [ma]),
    sb.from('bao_gia_dong').select('stt').eq('bao_gia_id', id).order('stt', { ascending: false }).limit(1),
  ]);
  if (!dm) throw new Error(`Không có mã định mức ${ma}`);
  const { error } = await sb.from('bao_gia_dong').insert({
    bao_gia_id: id, stt: (dong?.[0]?.stt ?? 0) + 1, dinh_muc_ma: dm.ma, dien_giai: dm.ten, dvt: dm.dvt,
    so_luong: soLuong, he_so: heSo, don_gia: gia[ma] ?? 0,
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
    tieu_de: s(f, 'tieu_de') || null, ngay_lap: s(f, 'ngay_lap') || undefined, cong_trinh: s(f, 'cong_trinh') || null, ghi_chu: s(f, 'ghi_chu') || null,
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

/** Tính lại đơn giá các dòng theo giá áp dụng hiện tại của báo giá */
async function tinhLaiDong(id: string) {
  const sb = await supabaseServer();
  const { data: dong } = await sb.from('bao_gia_dong').select('id, dinh_muc_ma').eq('bao_gia_id', id);
  const ma = [...new Set((dong ?? []).map((d) => d.dinh_muc_ma).filter(Boolean))] as string[];
  const gia = await donGiaChoBaoGia(sb, id, ma);
  for (const d of dong ?? []) if (d.dinh_muc_ma) await sb.from('bao_gia_dong').update({ don_gia: gia[d.dinh_muc_ma] ?? 0 }).eq('id', d.id);
}

async function ghiGiaRieng(id: string, gia: Record<string, number>, nguon: string, thayHet: boolean) {
  const sb = await supabaseServer();
  if (thayHet) await sb.from('bao_gia_gia').delete().eq('bao_gia_id', id);
  const rows = Object.entries(gia).filter(([, v]) => Number.isFinite(v)).map(([tai_nguyen_ma, don_gia]) => ({ bao_gia_id: id, tai_nguyen_ma, don_gia }));
  if (rows.length) {
    const { error } = await sb.from('bao_gia_gia').upsert(rows);
    if (error) throw new Error(error.message);
  }
  await sb.from('bao_gia').update({ nguon_gia: nguon, updated_at: new Date().toISOString() }).eq('id', id);
  await tinhLaiDong(id);
  await sb.from('bao_gia_lich_su').insert({ bao_gia_id: id, hanh_dong: 'cap_nhat_don_gia', noi_dung: nguon });
  revalidatePath(`/bao-gia/${id}`);
}

/** Nhập tay: các ô gia_<mã> trong form */
export async function luuGiaThuCong(f: FormData) {
  const id = s(f, 'id');
  const gia: Record<string, number> = {};
  for (const [k, v] of f.entries()) if (k.startsWith('gia_') && String(v).trim() !== '') gia[k.slice(4)] = Number(v);
  await ghiGiaRieng(id, gia, 'nhập thủ công', false);
  redirect(`/bao-gia/${id}/don-gia?ok=1`);
}

/** Tự cập nhật: sao chép toàn bộ giá từ một bảng giá chung (khu vực/tỉnh) */
export async function layGiaTuBangGia(f: FormData) {
  const sb = await supabaseServer();
  const id = s(f, 'id');
  const nguon = s(f, 'bang_gia_id');
  const [{ data: g }, { data: bg }] = await Promise.all([
    sb.from('gia_tai_nguyen').select('tai_nguyen_ma, don_gia').eq('bang_gia_id', nguon),
    sb.from('bang_gia').select('ten').eq('id', nguon).single(),
  ]);
  await ghiGiaRieng(id, Object.fromEntries((g ?? []).map((x) => [x.tai_nguyen_ma, Number(x.don_gia)])), `bảng giá ${bg?.ten ?? ''}`, true);
  redirect(`/bao-gia/${id}/don-gia?ok=1`);
}

/** Nhập file giá tỉnh: một hoặc nhiều file (PDF có chữ, Excel, CSV), ví dụ riêng vật liệu, nhân công, máy */
export async function nhapFileGia(f: FormData) {
  const sb = await supabaseServer();
  const id = s(f, 'id');
  const files = (f.getAll('file') as File[]).filter((x) => x && x.size);
  if (!files.length) redirect(`/bao-gia/${id}/don-gia?loi=${encodeURIComponent('Chưa chọn file')}`);
  // tên để khớp: tên tài nguyên và tên hiển thị trong định mức (vd "Điện năng" ~ "Năng lượng điện")
  const [{ data: tn }, { data: hp }] = await Promise.all([
    sb.from('tai_nguyen').select('ma, ten'),
    sb.from('dinh_muc_hao_phi').select('tai_nguyen_ma, ten_hien_thi'),
  ]);
  const ten = [...(tn ?? []), ...(hp ?? []).map((h) => ({ ma: h.tai_nguyen_ma, ten: h.ten_hien_thi ?? '' }))];
  const gia: Record<string, number> = {};
  const baoCao: string[] = [];
  for (const file of files) {
    try {
      const r = await docFileGia(Buffer.from(await file.arrayBuffer()), file.name, ten);
      Object.assign(gia, r);
      baoCao.push(`${file.name}: ${Object.keys(r).length} giá`);
    } catch (e) {
      baoCao.push(`${file.name}: ${(e as Error).message}`);
    }
  }
  const n = Object.keys(gia).length;
  if (!n) redirect(`/bao-gia/${id}/don-gia?loi=${encodeURIComponent('Không tìm thấy giá nào khớp. ' + baoCao.join(' · '))}`);
  await ghiGiaRieng(id, gia, `file giá tỉnh: ${files.map((x) => x.name).join(', ')}`, false);
  redirect(`/bao-gia/${id}/don-gia?ok=${n}&bc=${encodeURIComponent(baoCao.join(' · '))}`);
}

export async function boGiaRieng(f: FormData) {
  const sb = await supabaseServer();
  const id = s(f, 'id');
  await sb.from('bao_gia_gia').delete().eq('bao_gia_id', id);
  await sb.from('bao_gia').update({ nguon_gia: null }).eq('id', id);
  await tinhLaiDong(id);
  revalidatePath(`/bao-gia/${id}`);
  redirect(`/bao-gia/${id}/don-gia`);
}

/** Chỉ admin (RLS chặn các vai trò khác) */
export async function xoaBaoGia(f: FormData) {
  const sb = await supabaseServer();
  const { error, count } = await sb.from('bao_gia').delete({ count: 'exact' }).eq('id', s(f, 'id'));
  if (error || !count) throw new Error(error?.message ?? 'Không có quyền xóa báo giá này');
  revalidatePath('/bao-gia');
  redirect('/bao-gia');
}
