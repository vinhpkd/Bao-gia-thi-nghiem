import { test } from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { docFileGia } from './doc-file-gia.ts';

const TN = [{ ma: 'KS4', ten: 'Kỹ sư bậc 4,0/8' }, { ma: 'VL221', ten: 'Điện năng' }];

test('đọc CSV: khớp theo mã và theo tên', async () => {
  const csv = 'Mã;Tên;Đơn giá\nKS4;Kỹ sư;350000\n;Điện năng;2100\n;Không có;5';
  assert.deepEqual(await docFileGia(Buffer.from(csv), 'gia.csv', TN), { KS4: 350000, VL221: 2100 });
});

test('đọc Excel: lấy ô số cuối cùng của dòng', async () => {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Gia');
  ws.addRow(['STT', 'Tên tài nguyên', 'ĐVT', 'Đơn giá']);
  ws.addRow([1, 'kỹ sư bậc 4,0/8', 'công', 360000]);
  ws.addRow([2, 'VL221', 'kWh', 2200]);
  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  assert.deepEqual(await docFileGia(buf, 'gia.xlsx', TN), { KS4: 360000, VL221: 2200 });
});
