import { test } from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { docFileGia, khopDong, soVN } from './doc-file-gia.ts';

const TN = [{ ma: 'KS4', ten: 'Kỹ sư bậc 4,0/8' }, { ma: 'VL221', ten: 'Năng lượng điện' }, { ma: 'VL221', ten: 'Điện năng' }];

test('số kiểu Việt Nam', () => {
  assert.equal(soVN('350.000'), 350000);
  assert.equal(soVN('2.150,5'), 2150.5);
  assert.equal(soVN('350,000.5'), 350000.5);
  assert.ok(Number.isNaN(soVN('4/8')));
});

test('khớp theo mã, theo tên, bỏ qua dòng không khớp', () => {
  const r = khopDong([['1', 'Kỹ sư bậc 4/8', 'công', '350.000'], ['2', 'Điện năng', 'kWh', '2.150,5'], ['Không liên quan', '5']], TN);
  assert.deepEqual(r, { KS4: 350000, VL221: 2150.5 });
});

test('đọc CSV', async () => {
  const csv = 'Mã;Tên;Đơn giá\nKS4;Kỹ sư;350000\n;Điện năng;2100';
  assert.deepEqual(await docFileGia(Buffer.from(csv), 'gia.csv', TN), { KS4: 350000, VL221: 2100 });
});

test('đọc Excel', async () => {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Gia');
  ws.addRow(['STT', 'Tên tài nguyên', 'ĐVT', 'Đơn giá']);
  ws.addRow([1, 'kỹ sư bậc 4,0/8', 'công', 360000]);
  ws.addRow([2, 'VL221', 'kWh', 2200]);
  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  assert.deepEqual(await docFileGia(buf, 'gia.xlsx', TN), { KS4: 360000, VL221: 2200 });
});

test('đọc PDF có lớp chữ', async () => {
  const { readFileSync } = await import('node:fs');
  const buf = readFileSync(new URL('./fixtures/gia_mau.pdf', import.meta.url));
  assert.deepEqual(await docFileGia(buf, 'gia.pdf', TN), { KS4: 350000, VL221: 2150.5 });
});
