/** Mẫu báo giá 2: số lượng theo từng xưởng/khu. */

/** Tách danh sách xưởng/khu nhập dạng "Xưởng A; Xưởng B" (chấp nhận cả xuống dòng). */
export function tachKhu(s: string): string[] {
  return s.split(/[;\n]/).map((t) => t.trim()).filter(Boolean);
}

/** Sắp lại số lượng của một dòng khi danh sách xưởng đổi: giữ theo tên, xưởng mới = vị trí cũ hoặc 0. */
export function doiKhu(cu: string[], moi: string[], sl: (number | string)[]): number[] {
  const theoTen = new Map(cu.map((k, j) => [k, Number(sl[j]) || 0]));
  return moi.map((k, j) => theoTen.get(k) ?? (cu.includes(moi[j]) ? 0 : Number(sl[j]) || 0));
}

export const tong = (a: (number | string)[]) => a.reduce<number>((s, v) => s + (Number(v) || 0), 0);

/** Tổng số lượng theo từng xưởng của cả bảng. */
export function tongTheoKhu(soKhu: number, dong: { sl_khu?: (number | string)[] | null }[]): number[] {
  return Array.from({ length: soKhu }, (_, j) => tong(dong.map((d) => d.sl_khu?.[j] ?? 0)));
}
