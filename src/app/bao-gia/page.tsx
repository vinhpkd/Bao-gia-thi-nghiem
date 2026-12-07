import Link from 'next/link';
import { nguoiDung, duocLapBaoGia } from '@/lib/supabase/server';
import { TRANG_THAI } from '@/lib/format';
import { taoBaoGia } from './actions';

export default async function DanhSachBaoGia({ searchParams }: { searchParams: Promise<{ tt?: string; q?: string }> }) {
  const sp = await searchParams;
  const { sb, profile } = await nguoiDung();
  let query = sb.from('bao_gia').select('id, so, tieu_de, mau, trang_thai, updated_at, cong_ty_kh(ten), bang_gia(ten)').order('updated_at', { ascending: false }).limit(200);
  if (sp.tt) query = query.eq('trang_thai', sp.tt);
  const lapDuoc = duocLapBaoGia(profile?.vai_tro);
  const [{ data: list }, { data: kh }, { data: bg }, { data: mau }] = await Promise.all([
    query,
    lapDuoc ? sb.from('cong_ty_kh').select('id, ten').order('ten') : Promise.resolve({ data: [] }),
    lapDuoc ? sb.from('bang_gia').select('id, ten').order('hieu_luc_tu', { ascending: false }) : Promise.resolve({ data: [] }),
    lapDuoc ? sb.from('mau_bao_gia').select('id, ten, cong_ty_kh(ten)').order('created_at', { ascending: false }) : Promise.resolve({ data: [] }),
  ]);
  const q = (sp.q ?? '').toLowerCase();
  const rows = (list ?? []).filter((x) => {
    const ten = (x.cong_ty_kh as unknown as { ten: string } | null)?.ten ?? '';
    return !q || (x.so + ' ' + ten + ' ' + (x.tieu_de ?? '')).toLowerCase().includes(q);
  });
  return (
    <>
      {lapDuoc && (
        <section className="card">
          <h2>Tạo báo giá</h2>
          <form action={taoBaoGia} className="row">
            <select name="cong_ty_kh_id" required defaultValue="">
              <option value="" disabled>Chọn khách hàng</option>
              {kh?.map((k) => <option key={k.id} value={k.id}>{k.ten}</option>)}
            </select>
            <select name="bang_gia_id" required>{bg?.map((b) => <option key={b.id} value={b.id}>{b.ten}</option>)}</select>
            <select name="mau_id" defaultValue="">
              <option value="">Không dùng mẫu</option>
              {mau?.map((m) => <option key={m.id} value={m.id}>{m.ten} · {(m.cong_ty_kh as unknown as { ten: string } | null)?.ten}</option>)}
            </select>
            <select name="mau" defaultValue="1" aria-label="Mẫu báo giá">
              <option value="1">Mẫu báo giá 1 · Báo giá dịch vụ thí nghiệm</option>
              <option value="2">Mẫu báo giá 2 · Bảng thống kê theo xưởng (Việt – Trung)</option>
            </select>
            <input name="tieu_de" placeholder="Tiêu đề (không bắt buộc)" />
            <button className="btn p">Tạo</button>
          </form>
          <p className="mut">Chưa có khách hàng? Thêm ở trang <Link href="/khach-hang">Khách hàng</Link>.</p>
        </section>
      )}
      <section className="card">
        <h1>Báo giá</h1>
        <form className="row" style={{ margin: '8px 0' }}>
          <input name="q" defaultValue={sp.q} placeholder="Tìm số, khách hàng, tiêu đề" />
          <select name="tt" defaultValue={sp.tt ?? ''}>
            <option value="">Mọi trạng thái</option>
            {Object.entries(TRANG_THAI).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <button className="btn">Lọc</button>
        </form>
        <div className="scroll">
          <table>
            <thead><tr><th>Số</th><th>Khách hàng</th><th>Tiêu đề</th><th>Mẫu</th><th>Bảng giá</th><th>Trạng thái</th><th>Cập nhật</th></tr></thead>
            <tbody>
              {rows.map((x) => (
                <tr key={x.id}>
                  <td><Link href={`/bao-gia/${x.id}`}><b>{x.so}</b></Link></td>
                  <td>{(x.cong_ty_kh as unknown as { ten: string } | null)?.ten}</td>
                  <td>{x.tieu_de}</td>
                  <td>Mẫu {x.mau ?? 1}</td>
                  <td>{(x.bang_gia as unknown as { ten: string } | null)?.ten}</td>
                  <td><span className={`tag s-${x.trang_thai}`}>{TRANG_THAI[x.trang_thai]}</span></td>
                  <td className="mut">{new Date(x.updated_at).toLocaleString('vi-VN')}</td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={7} className="mut">Chưa có báo giá.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
