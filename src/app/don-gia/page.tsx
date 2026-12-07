import Link from 'next/link';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { nguoiDung, supabaseServer } from '@/lib/supabase/server';
import { fm } from '@/lib/format';

async function taoPhienBan(f: FormData) {
  'use server';
  const sb = await supabaseServer();
  const v = (k: string) => String(f.get(k) ?? '').trim();
  const { data: moi, error } = await sb.from('bang_gia').insert({
    ten: v('ten'), khu_vuc: v('khu_vuc'), don_vi: v('don_vi') || 'NPSC', hieu_luc_tu: v('hieu_luc_tu'),
    ty_le_chi_phi_chung: Number(v('cpc')) || 65, ty_le_thu_nhap: Number(v('tl')) || 6, ty_le_vat: Number(v('vat')) || 8,
  }).select('id').single();
  if (error) throw new Error(error.message);
  const nguon = v('nguon');
  if (nguon) {
    const { data: g } = await sb.from('gia_tai_nguyen').select('tai_nguyen_ma, don_gia').eq('bang_gia_id', nguon);
    if (g?.length) await sb.from('gia_tai_nguyen').insert(g.map((x) => ({ ...x, bang_gia_id: moi.id })));
  }
  redirect(`/don-gia?bg=${moi.id}`);
}

async function suaGia(f: FormData) {
  'use server';
  const sb = await supabaseServer();
  const bg = String(f.get('bg'));
  await sb.from('gia_tai_nguyen').upsert({ bang_gia_id: bg, tai_nguyen_ma: String(f.get('ma')), don_gia: Number(f.get('gia')) || 0 });
  revalidatePath('/don-gia');
}

export default async function DonGia({ searchParams }: { searchParams: Promise<{ bg?: string; loai?: string }> }) {
  const sp = await searchParams;
  const { sb, profile } = await nguoiDung();
  const admin = profile?.vai_tro === 'admin';
  const { data: ds } = await sb.from('bang_gia').select('*').order('hieu_luc_tu', { ascending: false });
  const bg = ds?.find((x) => x.id === sp.bg) ?? ds?.[0];
  const loai = sp.loai ?? 'NC';
  const [{ data: tn }, { data: gia }] = await Promise.all([
    sb.from('tai_nguyen').select('ma, ten, dvt').eq('loai', loai).order('ma'),
    bg ? sb.from('gia_tai_nguyen').select('tai_nguyen_ma, don_gia').eq('bang_gia_id', bg.id) : Promise.resolve({ data: [] }),
  ]);
  const g = Object.fromEntries((gia ?? []).map((x) => [x.tai_nguyen_ma, Number(x.don_gia)]));
  return (
    <>
      <section className="card">
        <h1>Đơn giá</h1>
        <p className="mut">Mỗi bảng giá là một phiên bản theo khu vực, đơn vị và thời gian hiệu lực. Báo giá đã lập giữ nguyên đơn giá tại thời điểm lập.</p>
        <div className="scroll"><table>
          <thead><tr><th>Bảng giá</th><th>Khu vực</th><th>Đơn vị</th><th>Hiệu lực</th><th className="n">Chi phí chung</th><th className="n">Thu nhập</th><th className="n">VAT</th></tr></thead>
          <tbody>{ds?.map((x) => (
            <tr key={x.id} style={x.id === bg?.id ? { background: '#e9f0fb' } : undefined}>
              <td><Link href={`/don-gia?bg=${x.id}`}>{x.ten}</Link></td><td>{x.khu_vuc}</td><td>{x.don_vi}</td>
              <td>{x.hieu_luc_tu}{x.hieu_luc_den ? ` → ${x.hieu_luc_den}` : ''}</td>
              <td className="n">{x.ty_le_chi_phi_chung}%</td><td className="n">{x.ty_le_thu_nhap}%</td><td className="n">{x.ty_le_vat}%</td>
            </tr>
          ))}</tbody>
        </table></div>
      </section>
      {admin && (
        <section className="card">
          <h2>Tạo phiên bản bảng giá mới</h2>
          <form action={taoPhienBan} style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))' }}>
            <input name="ten" placeholder="Tên, ví dụ Đơn giá KV1 2027" required />
            <input name="khu_vuc" placeholder="Khu vực, ví dụ KV1" required />
            <input name="don_vi" placeholder="Đơn vị áp dụng" />
            <label>Hiệu lực từ <input name="hieu_luc_tu" type="date" required /></label>
            <label>Chi phí chung % <input name="cpc" type="number" step="any" defaultValue={65} /></label>
            <label>Thu nhập % <input name="tl" type="number" step="any" defaultValue={6} /></label>
            <label>VAT % <input name="vat" type="number" step="any" defaultValue={8} /></label>
            <select name="nguon" defaultValue={bg?.id ?? ''}><option value="">Không sao chép giá</option>{ds?.map((x) => <option key={x.id} value={x.id}>Sao chép giá từ {x.ten}</option>)}</select>
            <button className="btn p">Tạo</button>
          </form>
        </section>
      )}
      {bg && (
        <section className="card">
          <h2>Giá tài nguyên · {bg.ten}</h2>
          <div className="row" style={{ marginBottom: 8 }}>
            {[['NC', 'Nhân công'], ['M', 'Máy thi công'], ['VL', 'Vật liệu']].map(([k, t]) => (
              <Link key={k} className={'btn' + (k === loai ? ' p' : '')} href={`/don-gia?bg=${bg.id}&loai=${k}`}>{t}</Link>
            ))}
          </div>
          <div className="scroll"><table>
            <thead><tr><th>Mã</th><th>Tên</th><th>ĐVT</th><th className="n">Đơn giá</th></tr></thead>
            <tbody>{tn?.map((t) => (
              <tr key={t.ma}>
                <td className="code">{t.ma}</td><td>{t.ten}</td><td>{t.dvt}</td>
                <td className="n">{admin ? (
                  <form action={suaGia} className="row" style={{ justifyContent: 'flex-end' }}>
                    <input type="hidden" name="bg" value={bg.id} /><input type="hidden" name="ma" value={t.ma} />
                    <input name="gia" type="number" step="any" defaultValue={g[t.ma] ?? ''} style={{ width: 130, textAlign: 'right' }} />
                    <button className="btn">Lưu</button>
                  </form>
                ) : fm(g[t.ma])}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </section>
      )}
    </>
  );
}
