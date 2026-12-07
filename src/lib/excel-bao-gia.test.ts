import { test } from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { bangMau1, bangMau2, type DuLieu } from './excel-bao-gia.ts';

const data = (mau: number): DuLieu => ({
  b: { so: 'BG-2026-0001', mau, cac_khu: mau === 2 ? ['Xưởng A', 'Xưởng B'] : [], tieu_de: 'Bảng thống kê yêu cầu thí nghiệm', ngay_lap: '2026-08-05', chi_phi_di_lai: 0, ty_le_vat: 8, hieu_luc_ngay: 30 },
  kh: { ten: 'Công ty ABC', dia_chi: null },
  dong: [
    { stt: 1, dien_giai: 'Máy cắt VCB 24kV 斷路器', dvt: 'Máy', so_luong: 5, he_so: 1, don_gia: 1000000, tan_suat: '1次/年', sl_khu: [2, 3] },
    { stt: 2, dien_giai: 'Nhân công vệ sinh tủ', dvt: 'Tủ', so_luong: 4, he_so: 1, don_gia: 1950000, sl_khu: [0, 4] },
  ],
  tong: { truocThue: 12800000, vat: 1024000, sauThue: 13824000 },
});

test('Excel mẫu 2 có cột theo xưởng, tổng và chữ ký', async () => {
  const wb = new ExcelJS.Workbook();
  bangMau2(wb, data(2));
  const ws = wb.getWorksheet('Bảng TH Giá')!;
  const text = (r: number) => (ws.getRow(r).values as unknown[]).map((v) => (v && typeof v === 'object' && 'formula' in v ? '=' + (v as { formula: string }).formula : v)).join('|');
  const all = Array.from({ length: ws.rowCount }, (_, i) => text(i + 1)).join('\n');
  assert.match(all, /BÁO GIÁ \/ 报价/);
  assert.match(all, /\|Xưởng A\|Xưởng B\|/);
  assert.match(all, /Máy cắt VCB 24kV 斷路器\|1次\/年\|=SUM\(F\d+:G\d+\)\|Máy\|2\|3\|1000000\|=ROUND\(H\d+\*D\d+,0\)/);
  assert.match(all, /TỔNG CỘNG 合計/);
  assert.match(all, /KT\. GIÁM ĐỐC \/ 代署长/);
  assert.equal(ws.pageSetup.orientation, 'landscape');
  await wb.xlsx.writeBuffer();
});

test('Excel mẫu 1 vẫn như cũ', async () => {
  const wb = new ExcelJS.Workbook();
  bangMau1(wb, data(1));
  const ws = wb.getWorksheet('Báo giá')!;
  assert.equal(ws.getCell('A3').value, 'BẢNG BÁO GIÁ');
  await wb.xlsx.writeBuffer();
});
