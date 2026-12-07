import ExcelJS from 'exceljs';

const chuan = (t: unknown) => String(t ?? '').normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Đọc file đơn giá (xlsx hoặc csv). Mỗi dòng có một ô là mã tài nguyên (vd KS4, VL221) hoặc tên tài nguyên,
 * và ít nhất một ô số dương; lấy ô số cuối cùng của dòng làm đơn giá.
 */
export async function docFileGia(buf: Buffer, ten: string, taiNguyen: { ma: string; ten: string }[]) {
  const theoMa = new Map(taiNguyen.map((t) => [t.ma.toUpperCase(), t.ma]));
  const theoTen = new Map(taiNguyen.map((t) => [chuan(t.ten), t.ma]));
  const dong: unknown[][] = [];
  if (ten.toLowerCase().endsWith('.csv')) {
    for (const line of buf.toString('utf8').split(/\r?\n/)) {
      const cells = line.split(/[;,\t]/).map((c) => c.trim().replace(/^"|"$/g, ''));
      dong.push(cells.map((c) => (/^\d+([.,]\d+)?$/.test(c) ? Number(c.replace(',', '.')) : c)));
    }
  } else {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    wb.eachSheet((ws) =>
      ws.eachRow((row) => {
        const vals = (row.values as unknown[]).slice(1).map((v) => (v && typeof v === 'object' && 'result' in v ? (v as { result: unknown }).result : v));
        dong.push(vals);
      }),
    );
  }
  const out: Record<string, number> = {};
  for (const r of dong) {
    const so = r.filter((v): v is number => typeof v === 'number' && v > 0);
    if (!so.length) continue;
    let ma: string | undefined;
    for (const v of r) {
      if (typeof v !== 'string') continue;
      ma = theoMa.get(v.trim().toUpperCase()) ?? theoTen.get(chuan(v));
      if (ma) break;
    }
    if (ma) out[ma] = so[so.length - 1];
  }
  return out;
}
