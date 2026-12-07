import ExcelJS from 'exceljs';
import { taiBaoGia } from '@/lib/bao-gia';
import { supabaseServer } from '@/lib/supabase/server';
import { bangMau1, bangMau2 } from '@/lib/excel-bao-gia';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await taiBaoGia(id);
  if (!data) return new Response('Không tìm thấy báo giá', { status: 404 });
  const { b, kh, dong, tong } = data;

  const wb = new ExcelJS.Workbook();
  if (b.mau === 2) bangMau2(wb, data);
  else bangMau1(wb, data);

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
