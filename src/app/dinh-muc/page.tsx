import Link from 'next/link';
import { nguoiDung, duocLapBaoGia } from '@/lib/supabase/server';
import { donGia, type HaoPhi } from '@/lib/pricing';
import { CHUONG, fm, fq } from '@/lib/format';

type SP = { q?: string; ch?: string; ma?: string; bg?: string };

export default async function DinhMuc({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { sb, profile } = await nguoiDung();
  const q = (sp.q ?? '').trim();

  let query = sb.from('dinh_muc').select('ma, ten, dvt').order('ma').limit(200);
  if (sp.ch) query = query.like('ma', `${sp.ch}.%`);
  if (q) query = query.or(`ma.ilike.%${q.replace(/[%,()]/g, '')}%,ten.ilike.%${q.replace(/[%,()]/g, '')}%`);
  const [{ data: list }, { data: bangGia }] = await Promise.all([
    query,
    sb.from('bang_gia').select('id, ten, khu_vuc, ty_le_chi_phi_chung, ty_le_thu_nhap').order('hieu_luc_tu', { ascending: false }),
  ]);

  const link = (o: Partial<SP>) => '/dinh-muc?' + new URLSearchParams(Object.entries({ ...sp, ...o }).filter(([, v]) => v) as [string, string][]);

  let chiTiet = null;
  if (sp.ma) {
    const [{ data: dm }, { data: hp }] = await Promise.all([
      sb.from('dinh_muc').select('*').eq('ma', sp.ma).single(),
      sb.from('dinh_muc_hao_phi').select('stt, tai_nguyen_ma, ten_hien_thi, dvt, loai, dinh_muc').eq('dinh_muc_ma', sp.ma).order('stt'),
    ]);
    const bg = bangGia?.find((b) => b.id === sp.bg) ?? bangGia?.[0];
    let gia: Record<string, number> = {};
    if (bg && hp?.length) {
      const { data: g } = await sb.from('gia_tai_nguyen').select('tai_nguyen_ma, don_gia').eq('bang_gia_id', bg.id).in('tai_nguyen_ma', hp.map((h) => h.tai_nguyen_ma));
      gia = Object.fromEntries((g ?? []).map((x) => [x.tai_nguyen_ma, Number(x.don_gia)]));
    }
    const p = bg ? donGia((hp ?? []) as HaoPhi[], gia, { ...bg, vat_lieu_khac_pct: dm?.vat_lieu_khac_pct }) : null;
    const sec = (loai: string, ten: string) => (
      <>
        <tr className="sec"><td colSpan={5}>{ten}</td></tr>
        {hp?.filter((h) => h.loai === loai).map((h) => (
          <tr key={h.stt}>
            <td>{h.ten_hien_thi}<div className="mut">{h.tai_nguyen_ma}</div></td>
            <td>{h.dvt}</td>
            <td className="n">{fq(h.dinh_muc)}</td>
            <td className="n">{bg ? fm(gia[h.tai_nguyen_ma]) : ''}</td>
            <td className="n">{bg ? fm(h.dinh_muc * (gia[h.tai_nguyen_ma] ?? 0)) : ''}</td>
          </tr>
        ))}
      </>
    );
    chiTiet = dm && (
      <>
        <span className="code">{dm.ma}</span>
        <h2>{dm.ten}</h2>
        <p className="mut">Đơn vị: {dm.dvt} · {CHUONG[dm.ma.slice(0, 2)]}{dm.nhom ? ' · ' + dm.nhom : ''}</p>
        {bangGia && bangGia.length > 0 && (
          <div className="row">
            <span className="mut">Bảng giá:</span>
            {bangGia.map((b) => (
              <Link key={b.id} href={link({ bg: b.id })} className={'btn' + (b.id === bg?.id ? ' p' : '')}>{b.ten}</Link>
            ))}
          </div>
        )}
        {p && <div className="kv"><div><span className="mut">Đơn giá trước thuế</span><b>{fm(p.G)} đ</b></div></div>}
        <div className="scroll">
          <table>
            <thead><tr><th>Thành phần hao phí</th><th>ĐVT</th><th className="n">Định mức</th><th className="n">Đơn giá</th><th className="n">Thành tiền</th></tr></thead>
            <tbody>{sec('VL', 'Vật liệu')}{sec('NC', 'Nhân công')}{sec('M', 'Máy thi công')}</tbody>
          </table>
        </div>
        {p && bg && (
          <table style={{ marginTop: 12 }}>
            <tbody>
              <tr><td>Vật liệu{dm.vat_lieu_khac_pct ? ` (gồm vật liệu khác ${dm.vat_lieu_khac_pct}%)` : ''}</td><td className="n">{fm(p.VL)}</td></tr>
              <tr><td>Nhân công</td><td className="n">{fm(p.NC)}</td></tr>
              <tr><td>Máy thi công</td><td className="n">{fm(p.M)}</td></tr>
              <tr><td>Chi phí chung {bg.ty_le_chi_phi_chung}% × NC</td><td className="n">{fm(p.C)}</td></tr>
              <tr><td>Thu nhập chịu thuế tính trước {bg.ty_le_thu_nhap}%</td><td className="n">{fm(p.TL)}</td></tr>
              <tr className="tot"><td>Đơn giá trước thuế</td><td className="n">{fm(p.G)}</td></tr>
            </tbody>
          </table>
        )}
        {duocLapBaoGia(profile?.vai_tro) && <p className="mut" style={{ marginTop: 12 }}>Thêm mã này vào báo giá trong màn hình chi tiết báo giá.</p>}
      </>
    );
  }

  return (
    <div className="grid2">
      <section className="card">
        <h1>Định mức thí nghiệm</h1>
        <form className="row" style={{ margin: '8px 0' }}>
          <input name="q" defaultValue={q} placeholder="Tìm mã hoặc tên công tác" style={{ flex: '1 1 200px' }} />
          <select name="ch" defaultValue={sp.ch ?? ''}>
            <option value="">Tất cả chương</option>
            {Object.entries(CHUONG).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <button className="btn">Tìm</button>
        </form>
        <div className="list">
          {list?.map((n) => (
            <Link key={n.ma} href={link({ ma: n.ma })} className={n.ma === sp.ma ? 'on' : ''}>
              <span className="code">{n.ma}</span><span>{n.ten}</span><span className="mut">{n.dvt}</span>
            </Link>
          ))}
          {!list?.length && <p className="mut">Không có mã nào khớp.</p>}
        </div>
      </section>
      <section className="card">{chiTiet ?? <><h2>Chọn một mã định mức</h2><p className="mut">Thành phần hao phí và đơn giá theo bảng giá sẽ hiện ở đây.</p></>}</section>
    </div>
  );
}
