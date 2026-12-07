import { revalidatePath } from 'next/cache';
import { nguoiDung, supabaseServer } from '@/lib/supabase/server';

async function themKhach(f: FormData) {
  'use server';
  const sb = await supabaseServer();
  const v = (k: string) => String(f.get(k) ?? '').trim() || null;
  const { error } = await sb.from('cong_ty_kh').insert({
    ten: v('ten'), ma_so_thue: v('ma_so_thue'), dia_chi: v('dia_chi'), nguoi_lien_he: v('nguoi_lien_he'), email: v('email'), dien_thoai: v('dien_thoai'),
  });
  if (error) throw new Error(error.message);
  revalidatePath('/khach-hang');
}

export default async function KhachHang({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const { sb } = await nguoiDung();
  let query = sb.from('cong_ty_kh').select('id, ten, ma_so_thue, dia_chi, nguoi_lien_he, email, dien_thoai, mau_bao_gia(id, ten)').order('ten').limit(300);
  if (q) query = query.ilike('ten', `%${q}%`);
  const { data } = await query;
  return (
    <>
      <section className="card">
        <h2>Thêm khách hàng</h2>
        <form action={themKhach} style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>
          <input name="ten" placeholder="Tên công ty / đơn vị" required />
          <input name="ma_so_thue" placeholder="Mã số thuế" />
          <input name="dia_chi" placeholder="Địa chỉ" />
          <input name="nguoi_lien_he" placeholder="Người liên hệ" />
          <input name="email" type="email" placeholder="Email" />
          <input name="dien_thoai" placeholder="Điện thoại" />
          <button className="btn p">Thêm</button>
        </form>
      </section>
      <section className="card">
        <h1>Khách hàng và mẫu báo giá</h1>
        <form className="row" style={{ margin: '8px 0' }}><input name="q" defaultValue={q} placeholder="Tìm tên công ty" /><button className="btn">Tìm</button></form>
        <div className="scroll"><table>
          <thead><tr><th>Công ty</th><th>MST</th><th>Liên hệ</th><th>Mẫu báo giá</th></tr></thead>
          <tbody>{data?.map((k) => (
            <tr key={k.id}>
              <td><b>{k.ten}</b><div className="mut">{k.dia_chi}</div></td>
              <td>{k.ma_so_thue}</td>
              <td>{k.nguoi_lien_he}<div className="mut">{[k.email, k.dien_thoai].filter(Boolean).join(' · ')}</div></td>
              <td>{(k.mau_bao_gia as { id: string; ten: string }[]).map((m) => m.ten).join(', ') || <span className="mut">Chưa có</span>}</td>
            </tr>
          ))}</tbody>
        </table></div>
      </section>
    </>
  );
}
