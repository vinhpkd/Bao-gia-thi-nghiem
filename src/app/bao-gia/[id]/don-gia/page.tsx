import Link from 'next/link';
import { notFound } from 'next/navigation';
import { nguoiDung, duocLapBaoGia } from '@/lib/supabase/server';
import { giaApDung } from '@/lib/gia-bao-gia';
import { fm } from '@/lib/format';
import { luuGiaThuCong, layGiaTuBangGia, nhapFileGia, boGiaRieng } from '../../actions';

type SP = { moi?: string; ok?: string; loi?: string; tat_ca?: string; bc?: string };

export default async function DonGiaRieng({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { sb, profile } = await nguoiDung();
  const { data: b } = await sb.from('bao_gia').select('so, trang_thai, nguon_gia, bang_gia_id').eq('id', id).maybeSingle();
  if (!b) notFound();
  const sua = duocLapBaoGia(profile?.vai_tro) && ['nhap', 'tra_lai'].includes(b.trang_thai);

  const [{ gia, giaChung, giaRieng }, { data: dong }, { data: bangGia }] = await Promise.all([
    giaApDung(sb, id),
    sb.from('bao_gia_dong').select('dinh_muc_ma').eq('bao_gia_id', id),
    sb.from('bang_gia').select('id, ten').order('hieu_luc_tu', { ascending: false }),
  ]);
  const ma = [...new Set((dong ?? []).map((d) => d.dinh_muc_ma).filter(Boolean))] as string[];
  const { data: hp } = ma.length ? await sb.from('dinh_muc_hao_phi').select('tai_nguyen_ma').in('dinh_muc_ma', ma) : { data: [] };
  const dung = new Set((hp ?? []).map((h) => h.tai_nguyen_ma));
  const tatCa = sp.tat_ca === '1' || dung.size === 0;
  const { data: tn } = await sb.from('tai_nguyen').select('ma, ten, dvt, loai').order('loai').order('ma');
  const ds = (tn ?? []).filter((t) => tatCa || dung.has(t.ma) || giaRieng[t.ma] != null);

  return (
    <>
      <section className="card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div>
            <h1>Đơn giá riêng · Báo giá {b.so}</h1>
            <p className="mut">
              Áp dụng riêng cho báo giá này, không ảnh hưởng bảng đơn giá chung.{' '}
              {b.nguon_gia ? `Đang dùng: ${b.nguon_gia}.` : 'Đang dùng bảng giá chung của báo giá.'}
            </p>
          </div>
          <Link className="btn p" href={`/bao-gia/${id}`}>{sp.moi ? 'Bỏ qua, vào báo giá →' : '← Về báo giá'}</Link>
        </div>
        {sp.ok && <p className="tag s-da_duyet">Đã cập nhật đơn giá riêng{Number(sp.ok) > 1 ? ` (${sp.ok} tài nguyên từ file)` : ''}; các hạng mục đã được tính lại.{sp.bc ? ` ${sp.bc}` : ''}</p>}
        {sp.loi && <p className="err">{sp.loi}</p>}
      </section>

      {sua && (
        <section className="card">
          <h2>Cách nhập đơn giá</h2>
          <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))' }}>
            <form action={nhapFileGia} className="card" style={{ margin: 0 }}>
              <h3>1. Nhập file giá tỉnh</h3>
              <p className="mut">Chọn một hoặc nhiều file PDF, Excel, CSV (có thể tách riêng vật liệu, nhân công, máy).</p>
              <input type="hidden" name="id" value={id} />
              <input type="file" name="file" accept=".pdf,.xlsx,.csv" multiple required />
              <button className="btn p" style={{ marginTop: 8 }}>Nhập file giá tỉnh</button>
            </form>
            <form action={layGiaTuBangGia} className="card" style={{ margin: 0 }}>
              <h3>2. Tự cập nhật từ bảng giá có sẵn</h3>
              <p className="mut">Sao chép toàn bộ giá của một bảng giá (khu vực, tỉnh, thời điểm) để dùng riêng cho báo giá này.</p>
              <input type="hidden" name="id" value={id} />
              <select name="bang_gia_id" defaultValue={b.bang_gia_id}>{bangGia?.map((x) => <option key={x.id} value={x.id}>{x.ten}</option>)}</select>
              <button className="btn p" style={{ marginTop: 8 }}>Cập nhật</button>
            </form>
            <div className="card" style={{ margin: 0 }}>
              <h3>3. Nhập thủ công</h3>
              <p className="mut">Sửa trực tiếp trong bảng bên dưới rồi bấm Lưu.</p>
              {Object.keys(giaRieng).length > 0 && (
                <form action={boGiaRieng}><input type="hidden" name="id" value={id} /><button className="btn d">Bỏ đơn giá riêng, dùng giá chung</button></form>
              )}
            </div>
          </div>
        </section>
      )}

      <section className="card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2>Giá tài nguyên áp dụng</h2>
          {dung.size > 0 && <Link href={`/bao-gia/${id}/don-gia${tatCa ? '' : '?tat_ca=1'}`}>{tatCa ? 'Chỉ hiện tài nguyên dùng trong báo giá' : 'Hiện tất cả tài nguyên'}</Link>}
        </div>
        <form action={luuGiaThuCong}>
          <input type="hidden" name="id" value={id} />
          <div className="scroll"><table>
            <thead><tr><th>Mã</th><th>Tài nguyên</th><th>ĐVT</th><th className="n">Giá chung</th><th className="n">Giá áp dụng</th></tr></thead>
            <tbody>{ds.map((t) => (
              <tr key={t.ma}>
                <td className="code">{t.ma}</td><td>{t.ten}</td><td>{t.dvt}</td>
                <td className="n mut">{fm(giaChung[t.ma])}</td>
                <td className="n">{sua ? (
                  <input name={`gia_${t.ma}`} type="number" step="any" defaultValue={giaRieng[t.ma] ?? ''} placeholder={fm(giaChung[t.ma])} style={{ width: 130, textAlign: 'right' }} />
                ) : <b>{fm(gia[t.ma])}</b>}</td>
              </tr>
            ))}</tbody>
          </table></div>
          {sua && <button className="btn p" style={{ marginTop: 10 }}>Lưu đơn giá riêng</button>}
        </form>
      </section>
    </>
  );
}
