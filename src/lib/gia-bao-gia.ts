import type { SupabaseClient } from '@supabase/supabase-js';
import { donGia, type HaoPhi } from '@/lib/pricing';

/** Giá tài nguyên áp dụng cho một báo giá: giá bảng giá chung, ghi đè bằng đơn giá riêng của báo giá (nếu có). */
export async function giaApDung(sb: SupabaseClient, baoGiaId: string) {
  const { data: b } = await sb.from('bao_gia').select('bang_gia_id, bang_gia(ty_le_chi_phi_chung, ty_le_thu_nhap)').eq('id', baoGiaId).single();
  if (!b) throw new Error('Không tìm thấy báo giá');
  const [{ data: chung }, { data: rieng }] = await Promise.all([
    sb.from('gia_tai_nguyen').select('tai_nguyen_ma, don_gia').eq('bang_gia_id', b.bang_gia_id),
    sb.from('bao_gia_gia').select('tai_nguyen_ma, don_gia').eq('bao_gia_id', baoGiaId),
  ]);
  const giaChung = Object.fromEntries((chung ?? []).map((x) => [x.tai_nguyen_ma, Number(x.don_gia)]));
  const giaRieng = Object.fromEntries((rieng ?? []).map((x) => [x.tai_nguyen_ma, Number(x.don_gia)]));
  const ts = b.bang_gia as unknown as { ty_le_chi_phi_chung: number; ty_le_thu_nhap: number };
  return { gia: { ...giaChung, ...giaRieng }, giaChung, giaRieng, ts };
}

/** Đơn giá trước thuế của các mã định mức, theo giá áp dụng của báo giá. */
export async function donGiaChoBaoGia(sb: SupabaseClient, baoGiaId: string, maList: string[]) {
  if (!maList.length) return {};
  const [{ gia, ts }, { data: hp }, { data: dm }] = await Promise.all([
    giaApDung(sb, baoGiaId),
    sb.from('dinh_muc_hao_phi').select('dinh_muc_ma, loai, tai_nguyen_ma, dinh_muc').in('dinh_muc_ma', maList),
    sb.from('dinh_muc').select('ma, vat_lieu_khac_pct').in('ma', maList),
  ]);
  const out: Record<string, number> = {};
  for (const ma of maList) {
    const rows = (hp ?? []).filter((h) => h.dinh_muc_ma === ma).map((h) => ({ ...h, dinh_muc: Number(h.dinh_muc) })) as HaoPhi[];
    const vlk = Number(dm?.find((d) => d.ma === ma)?.vat_lieu_khac_pct ?? 0);
    out[ma] = donGia(rows, gia, { ...ts, vat_lieu_khac_pct: vlk }).G;
  }
  return out;
}
