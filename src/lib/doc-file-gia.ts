import ExcelJS from 'exceljs';

/** Chuẩn hóa tên để so khớp: chữ thường, NFC, "4,0/8" → "4/8", gộp khoảng trắng */
export const chuanTen = (t: unknown) =>
  String(t ?? '').normalize('NFC').toLowerCase().replace(/(\d),0(?=\/)/g, '$1').replace(/\s+/g, ' ').trim();

/** Đọc số kiểu Việt Nam (350.000 ; 2.150,5) hoặc kiểu Anh (350,000.5) */
export function soVN(v: unknown): number {
  if (typeof v === 'number') return v;
  const t = String(v ?? '').trim();
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) return Number(t.replace(/\./g, '').replace(',', '.'));
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) return Number(t.replace(/,/g, ''));
  if (/^\d+([.,]\d+)?$/.test(t)) return Number(t.replace(',', '.'));
  return NaN;
}

export type TenTaiNguyen = { ma: string; ten: string };

/** Mỗi dòng: tìm mã hoặc tên tài nguyên, lấy số dương cuối cùng của dòng làm đơn giá */
export function khopDong(dong: unknown[][], taiNguyen: TenTaiNguyen[]) {
  const theoMa = new Map(taiNguyen.map((t) => [t.ma.toUpperCase(), t.ma]));
  const ten = [...new Map(taiNguyen.map((t) => [chuanTen(t.ten), t.ma])).entries()]
    .filter(([t]) => t.length > 3)
    .sort((a, b) => b[0].length - a[0].length);
  const out: Record<string, number> = {};
  for (const r of dong) {
    const so = r.map(soVN).filter((v) => v > 0 && Number.isFinite(v));
    if (!so.length) continue;
    let ma: string | undefined;
    for (const v of r) if (typeof v === 'string' && (ma = theoMa.get(v.trim().toUpperCase()))) break;
    if (!ma) {
      const line = chuanTen(r.filter((v) => typeof v === 'string').join(' '));
      ma = ten.find(([t]) => line.includes(t))?.[1];
    }
    if (ma) out[ma] = so[so.length - 1];
  }
  return out;
}

async function dongPdf(buf: Buffer) {
  const { getDocumentProxy } = await import('unpdf');
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const dong: unknown[][] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const tc = await (await pdf.getPage(p)).getTextContent();
    const lines = new Map<number, [number, string][]>();
    for (const it of tc.items as { str: string; transform: number[] }[]) {
      if (!it.str?.trim()) continue;
      const y = Math.round(it.transform[5] / 3);
      if (!lines.has(y)) lines.set(y, []);
      lines.get(y)!.push([it.transform[4], it.str.trim()]);
    }
    for (const y of [...lines.keys()].sort((a, b) => b - a))
      dong.push(lines.get(y)!.sort((a, b) => a[0] - b[0]).flatMap(([, s]) => s.split(/\s{2,}/)));
  }
  if (!dong.length) throw new Error('PDF là bản scan, không có lớp chữ');
  return dong;
}

/** Đọc một file giá tỉnh (PDF có lớp chữ, Excel hoặc CSV) */
export async function docFileGia(buf: Buffer, ten: string, taiNguyen: TenTaiNguyen[]) {
  const ext = ten.toLowerCase().split('.').pop();
  let dong: unknown[][] = [];
  if (ext === 'pdf') dong = await dongPdf(buf);
  else if (ext === 'csv') dong = buf.toString('utf8').split(/\r?\n/).map((l) => l.split(/[;\t]|,(?=\D)/).map((c) => c.trim().replace(/^"|"$/g, '')));
  else {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    wb.eachSheet((ws) =>
      ws.eachRow((row) => {
        dong.push((row.values as unknown[]).slice(1).map((v) => (v && typeof v === 'object' && 'result' in v ? (v as { result: unknown }).result : v)));
      }),
    );
  }
  return khopDong(dong, taiNguyen);
}
