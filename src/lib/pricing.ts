// Công thức đơn giá thí nghiệm (theo báo giá mẫu NPSC):
//   VL, NC, M = Σ (định mức hao phí × giá tài nguyên của khu vực); VL nhân thêm % vật liệu khác nếu có
//   C  = tỷ lệ chi phí chung × NC            (mặc định 65%)
//   TL = tỷ lệ thu nhập × (VL + NC + M + C)  (mặc định 6%)
//   Đơn giá trước thuế G = VL + NC + M + C + TL (làm tròn đồng)

export type HaoPhi = { loai: 'VL' | 'NC' | 'M'; tai_nguyen_ma: string; dinh_muc: number };
export type ThamSo = { ty_le_chi_phi_chung: number; ty_le_thu_nhap: number; vat_lieu_khac_pct?: number };

export function donGia(haoPhi: HaoPhi[], gia: Record<string, number>, ts: ThamSo) {
  const s = { VL: 0, NC: 0, M: 0 };
  for (const h of haoPhi) s[h.loai] += h.dinh_muc * (gia[h.tai_nguyen_ma] ?? 0);
  s.VL *= 1 + (ts.vat_lieu_khac_pct ?? 0) / 100;
  const T = s.VL + s.NC + s.M;
  const C = (s.NC * ts.ty_le_chi_phi_chung) / 100;
  const TL = ((T + C) * ts.ty_le_thu_nhap) / 100;
  return { ...s, T, C, TL, G: Math.round(T + C + TL) };
}

export type Dong = { so_luong: number; he_so: number; don_gia: number };

export function tongBaoGia(dong: Dong[], chiPhiDiLai: number, tyLeVat: number) {
  const truocThue = dong.reduce((s, d) => s + Math.round(d.don_gia * d.he_so * d.so_luong), 0) + Math.round(chiPhiDiLai);
  const vat = Math.round((truocThue * tyLeVat) / 100);
  return { truocThue, vat, sauThue: truocThue + vat };
}

const SO = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];

function baChuSo(x: number, day: boolean) {
  const h = Math.floor(x / 100), t = Math.floor((x % 100) / 10), u = x % 10;
  const s: string[] = [];
  if (day || h) s.push(SO[h] + ' trăm');
  if (t > 1) {
    s.push(SO[t] + ' mươi');
    if (u === 1) s.push('mốt');
    else if (u === 4) s.push('tư');
    else if (u === 5) s.push('lăm');
    else if (u) s.push(SO[u]);
  } else if (t === 1) {
    s.push('mười');
    if (u === 5) s.push('lăm');
    else if (u) s.push(SO[u]);
  } else if (u) {
    if (day || h) s.push('linh');
    s.push(SO[u]);
  }
  return s.join(' ');
}

/** Đọc số tiền bằng chữ, ví dụ 1250000 → "Một triệu hai trăm năm mươi nghìn đồng" */
export function soThanhChu(n: number): string {
  n = Math.round(n);
  if (n === 0) return 'Không đồng';
  const donVi = ['', ' nghìn', ' triệu', ' tỷ', ' nghìn tỷ', ' triệu tỷ'];
  const nhom: number[] = [];
  for (let x = n; x > 0; x = Math.floor(x / 1000)) nhom.push(x % 1000);
  const parts: string[] = [];
  for (let i = nhom.length - 1; i >= 0; i--) {
    if (nhom[i]) parts.push(baChuSo(nhom[i], i < nhom.length - 1) + donVi[i]);
  }
  const s = parts.join(' ').replace(/\s+/g, ' ').trim();
  return s[0].toUpperCase() + s.slice(1) + ' đồng';
}
