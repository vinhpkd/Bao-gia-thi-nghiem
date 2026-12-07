import type ExcelJS from 'exceljs';
import { soThanhChu } from './pricing.ts';
import { tongTheoKhu } from './mau2.ts';

type Dong = { id?: string; stt: number; dien_giai: string; dvt: string | null; so_luong: number; he_so: number; don_gia: number; tan_suat?: string | null; sl_khu?: (number | string)[] | null };
export type DuLieu = {
  b: { so: string; mau?: number | null; cac_khu?: string[] | null; tieu_de?: string | null; ngay_lap: string; cong_trinh?: string | null; chi_phi_di_lai: number | string; ty_le_vat: number | string; hieu_luc_ngay?: number | null };
  kh: { ten: string; dia_chi: string | null } | null;
  dong: Dong[];
  tong: { truocThue: number; vat: number; sauThue: number };
};
const vien = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } } as const;

export function bangMau1(wb: ExcelJS.Workbook, { b, kh, dong, tong }: DuLieu) {
  const ws = wb.addWorksheet('Báo giá', { pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  ws.columns = [{ width: 6 }, { width: 60 }, { width: 9 }, { width: 11 }, { width: 16 }, { width: 18 }];
  ws.addRow(['CÔNG TY DỊCH VỤ ĐIỆN LỰC MIỀN BẮC']).font = { bold: true, color: { argb: 'FF20398B' } };
  ws.addRow([]);
  const t = ws.addRow(['BẢNG BÁO GIÁ']); ws.mergeCells(`A${t.number}:F${t.number}`);
  t.font = { bold: true, size: 14 }; t.alignment = { horizontal: 'center' };
  const so = ws.addRow([`Số: ${b.so}`]); ws.mergeCells(`A${so.number}:F${so.number}`); so.alignment = { horizontal: 'center' };
  const d = new Date(b.ngay_lap + 'T00:00');
  const ng = ws.addRow([`Hà Nội, ngày ${d.getDate()} tháng ${d.getMonth() + 1} năm ${d.getFullYear()}`]); ws.mergeCells(`A${ng.number}:F${ng.number}`); ng.alignment = { horizontal: 'right' }; ng.font = { italic: true };
  ws.addRow([`Kính gửi: ${kh?.ten ?? ''}`]).font = { bold: true };
  if (kh?.dia_chi) ws.addRow([`Địa chỉ: ${kh.dia_chi}`]);
  if (b.cong_trinh) ws.addRow([`Công trình: ${b.cong_trinh}`]);
  ws.addRow([]);
  const h = ws.addRow(['TT', 'Nội dung công việc', 'ĐVT', 'Số lượng', 'Đơn giá (đ)', 'Thành tiền (đ)']);
  h.font = { bold: true };
  const dau = h.number;
  for (const d of dong) {
    const r = ws.addRow([d.stt, d.dien_giai, d.dvt, d.so_luong, Math.round(d.don_gia * d.he_so), null]);
    r.getCell(6).value = { formula: `ROUND(D${r.number}*E${r.number},0)` };
    r.getCell(2).alignment = { wrapText: true, vertical: 'top' };
  }
  if (Number(b.chi_phi_di_lai) > 0) ws.addRow([null, 'Chi phí đi lại', null, null, null, Number(b.chi_phi_di_lai)]);
  const cuoi = ws.lastRow!.number;
  const r1 = ws.addRow([null, 'Cộng trước thuế', null, null, null, { formula: `SUM(F${dau + 1}:F${cuoi})` }]);
  const r2 = ws.addRow([null, `Thuế GTGT ${b.ty_le_vat}%`, null, null, null, { formula: `ROUND(F${r1.number}*${Number(b.ty_le_vat) / 100},0)` }]);
  const r3 = ws.addRow([null, 'Tổng cộng', null, null, null, { formula: `F${r1.number}+F${r2.number}` }]);
  r1.font = r3.font = { bold: true };
  for (let i = dau; i <= r3.number; i++) {
    const row = ws.getRow(i);
    for (let c = 1; c <= 6; c++) row.getCell(c).border = vien;
    for (const c of [4, 5, 6]) row.getCell(c).numFmt = '#,##0.###';
  }
  ws.addRow([`Bằng chữ: ${soThanhChu(tong.sauThue)}.`]).font = { italic: true };
  ws.addRow([`Báo giá có hiệu lực ${b.hieu_luc_ngay} ngày kể từ ngày phát hành.`]);
}

/** Mẫu 2: bảng thống kê song ngữ theo xưởng, giống file BOQ (Bảng TH Giá). */
export function bangMau2(wb: ExcelJS.Workbook, { b, kh, dong }: DuLieu) {
  const khu = (b.cac_khu ?? []) as string[];
  const n = 7 + khu.length; // STT, Tên, Tần suất, Tổng SL, ĐVT, [xưởng...], Đơn giá, Tổng giá
  const L = (c: number) => ws.getColumn(c).letter;
  const ws = wb.addWorksheet('Bảng TH Giá', { pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  ws.columns = [{ width: 6 }, { width: 48 }, { width: 12 }, { width: 10 }, { width: 13 }, ...khu.map(() => ({ width: 10 })), { width: 15 }, { width: 17 }];
  const dongGop = (txt: string, opt: Partial<ExcelJS.Style> = {}) => {
    const r = ws.addRow([txt]); ws.mergeCells(r.number, 1, r.number, n);
    Object.assign(r.getCell(1), opt); return r;
  };
  dongGop('TỔNG CÔNG TY ĐIỆN LỰC MIỀN BẮC', { font: { bold: true } });
  dongGop('CÔNG TY DỊCH VỤ ĐIỆN LỰC MIỀN BẮC', { font: { bold: true, color: { argb: 'FF20398B' } } });
  dongGop('Đ/c: Số 2 Khu VP1 - Bán đảo Linh Đàm - P. Hoàng Liệt - TP. Hà Nội');
  ws.addRow([]);
  dongGop('BÁO GIÁ / 报价', { font: { bold: true, size: 14 }, alignment: { horizontal: 'center' } });
  dongGop(`Số: ${b.so}`, { alignment: { horizontal: 'center' } });
  if (b.tieu_de) dongGop(b.tieu_de, { font: { bold: true }, alignment: { horizontal: 'center', wrapText: true } });
  dongGop(`Khách hàng / 客户: ${kh?.ten ?? ''}${kh?.dia_chi ? ' · ' + kh.dia_chi : ''}`);

  const h1 = ws.addRow(['序號\nSTT', '檢測設備名稱\nTên thiết bị kiểm tra', '檢測頻率\nTần suất kiểm tra', '數量合計\nTổng số lượng', '度量单位\nĐơn vị tính',
    ...khu.map((_, j) => (j === 0 ? '各廠區數量\nSố lượng các xưởng' : null)), '單價/設備\nĐơn giá/thiết bị', '總價格\nTổng giá']);
  const h2 = ws.addRow([null, null, null, null, null, ...khu, null, null]);
  for (const c of [1, 2, 3, 4, 5, n - 1, n]) ws.mergeCells(h1.number, c, h2.number, c);
  if (khu.length > 1) ws.mergeCells(h1.number, 6, h1.number, 5 + khu.length);
  for (const r of [h1, h2]) { r.font = { bold: true }; r.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; }
  h1.height = 45;

  const c1 = h2.number + 1;
  const them = (stt: number, ten: string, ts: string | null, dvt: string | null, sl: number[], tongSl: number, gia: number) => {
    const r = ws.addRow([stt, ten, ts, null, dvt, ...sl, gia, null]);
    r.getCell(4).value = khu.length ? { formula: `SUM(${L(6)}${r.number}:${L(5 + khu.length)}${r.number})`, result: tongSl } : tongSl;
    r.getCell(n).value = { formula: `ROUND(${L(n - 1)}${r.number}*D${r.number},0)`, result: Math.round(gia * tongSl) };
    r.alignment = { vertical: 'top', wrapText: true };
  };
  for (const d of dong) them(d.stt, d.dien_giai, d.tan_suat ?? null, d.dvt, khu.map((_, j) => Number(d.sl_khu?.[j] ?? 0)), d.so_luong, Math.round(d.don_gia * d.he_so));
  if (Number(b.chi_phi_di_lai) > 0) them(dong.length + 1, 'Chi phí đi lại 調遣費', null, 'Trọn gói 全套', khu.map(() => 0), 1, Number(b.chi_phi_di_lai));
  const c2 = ws.lastRow!.number;

  const tk = tongTheoKhu(khu.length, dong);
  const tc = ws.addRow(['TỔNG CỘNG 合計', null, null, { formula: `SUM(D${c1}:D${c2})` }, null,
    ...khu.map((_, j) => ({ formula: `SUM(${L(6 + j)}${c1}:${L(6 + j)}${c2})`, result: tk[j] })), null, { formula: `SUM(${L(n)}${c1}:${L(n)}${c2})` }]);
  ws.mergeCells(tc.number, 1, tc.number, 3);
  const vat = ws.addRow([`Thuế GTGT ${b.ty_le_vat}% 增值税`]); ws.mergeCells(vat.number, 1, vat.number, n - 1);
  vat.getCell(n).value = { formula: `ROUND(${L(n)}${tc.number}*${Number(b.ty_le_vat) / 100},0)` };
  const st = ws.addRow(['Tổng giá sau thuế 含税总价']); ws.mergeCells(st.number, 1, st.number, n - 1);
  st.getCell(n).value = { formula: `${L(n)}${tc.number}+${L(n)}${vat.number}` };
  tc.font = st.font = { bold: true };
  for (let i = h1.number; i <= st.number; i++) {
    const row = ws.getRow(i);
    for (let c = 1; c <= n; c++) { row.getCell(c).border = vien; if (i >= c1 && c !== 1 && c !== 2 && c !== 3 && c !== 5) row.getCell(c).numFmt = '#,##0.###'; }
  }
  ws.addRow([]);
  const d = new Date(b.ngay_lap + 'T00:00');
  for (const [txt, bold] of [[`Hà Nội, ngày ${String(d.getDate()).padStart(2, '0')} tháng ${d.getMonth() + 1} năm ${d.getFullYear()}`, false], ['KT. GIÁM ĐỐC / 代署长', true], ['PHÓ GIÁM ĐỐC / 副总监', true]] as const) {
    const r = ws.addRow([]); r.getCell(n - 2).value = txt; ws.mergeCells(r.number, n - 2, r.number, n);
    r.getCell(n - 2).alignment = { horizontal: 'center' }; r.getCell(n - 2).font = bold ? { bold: true } : { italic: true };
  }
}
