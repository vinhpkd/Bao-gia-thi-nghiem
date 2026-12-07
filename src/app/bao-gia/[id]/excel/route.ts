import ExcelJS from 'exceljs';
import { taiBaoGia } from '@/lib/bao-gia';
import { supabaseServer } from '@/lib/supabase/server';
import { soThanhChu } from '@/lib/pricing';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await taiBaoGia(id);
  if (!data) return new Response('Không tìm thấy báo giá', { status: 404 });
  const { b, kh, dong, tong } = data;

  const wb = new ExcelJS.Workbook();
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
  const vien = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } } as const;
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

  const sb = await supabaseServer();
  await sb.from('bao_gia_lich_su').insert({ bao_gia_id: id, hanh_dong: 'xuat_excel' });
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${b.so}.xlsx"`,
    },
  });
}
