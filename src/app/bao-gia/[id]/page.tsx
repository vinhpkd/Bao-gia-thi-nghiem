import Link from 'next/link';
import { notFound } from 'next/navigation';
import { nguoiDung, duocLapBaoGia } from '@/lib/supabase/server';
import { taiBaoGia } from '@/lib/bao-gia';
import { fm, fq, TRANG_THAI } from '@/lib/format';
import { soThanhChu } from '@/lib/pricing';
import { themDong, themDongCoDinh, suaDong, xoaDong, suaThongTin, chuyenTrangThai, luuMau, xoaBaoGia } from '../actions';

const HANH_DONG: Record<string, string> = { tao: 'Tạo báo giá', sua: 'Sửa thông tin', ...TRANG_THAI, cho_duyet: 'Gửi duyệt', da_duyet: 'Duyệt', tra_lai: 'Trả lại', da_gui: 'Gửi khách hàng', xuat_excel: 'Xuất Excel', gui_email: 'Gửi email', cap_nhat_don_gia: 'Cập nhật đơn giá riêng' };

export default async function ChiTiet({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ profile }, data] = await Promise.all([nguoiDung(), taiBaoGia(id)]);
  if (!data) notFound();
  const { b, kh, bangGia, dong, lichSu, tong } = data;
  const vt = profile?.vai_tro;
  const m2 = b.mau === 2;
  const khu = (m2 ? b.cac_khu ?? [] : []) as string[];
  const nCot = 7 + (m2 ? 1 : 0) + khu.length;
  const sua = duocLapBaoGia(vt) && ['nhap', 'tra_lai'].includes(b.trang_thai);
  const nut = (den: string, nhan: string, cls = 'btn') => (
    <form action={chuyenTrangThai} key={den}>
      <input type="hidden" name="id" value={id} /><input type="hidden" name="den" value={den} />
      {den === 'tra_lai' && <input name="ghi_chu" placeholder="Lý do trả lại" required />}
      <button className={cls}>{nhan}</button>
    </form>
  );
  const buoc = [];
  if (duocLapBaoGia(vt) && ['nhap', 'tra_lai'].includes(b.trang_thai)) buoc.push(nut('cho_duyet', 'Gửi duyệt', 'btn p'));
  if (vt === 'admin' && b.trang_thai === 'cho_duyet') buoc.push(nut('da_duyet', 'Duyệt', 'btn p'), nut('tra_lai', 'Trả lại', 'btn d'));
  if (duocLapBaoGia(vt) && b.trang_thai === 'da_duyet') buoc.push(nut('da_gui', 'Đánh dấu đã gửi khách', 'btn p'));
  if ((duocLapBaoGia(vt) || vt === 'khach_hang') && b.trang_thai === 'da_gui') buoc.push(nut('kh_chap_nhan', 'Chấp nhận báo giá', 'btn p'), nut('kh_tu_choi', 'Từ chối', 'btn d'));

  return (
    <>
      <section className="card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div>
            <h1>{b.so} <span className={`tag s-${b.trang_thai}`}>{TRANG_THAI[b.trang_thai]}</span></h1>
            <p className="mut">Mẫu báo giá {m2 ? 2 : 1} · {kh?.ten} · Ngày lập {new Date(b.ngay_lap + 'T00:00').toLocaleDateString('vi-VN')}{vt !== 'khach_hang' ? ` · ${b.nguon_gia ? 'Đơn giá riêng: ' + b.nguon_gia : (bangGia?.ten ?? '')}` : ''}</p>
          </div>
          <div className="row">
            <Link className="btn" href={`/bao-gia/${id}/in`} target="_blank">In / lưu PDF</Link>
            <a className="btn" href={`/bao-gia/${id}/excel`}>Xuất Excel</a>
            {vt !== 'khach_hang' && <Link className="btn" href={`/bao-gia/${id}/don-gia`}>Đơn giá riêng</Link>}
            {vt === 'admin' && (
              <form action={xoaBaoGia}><input type="hidden" name="id" value={id} /><button className="btn d">Xóa báo giá</button></form>
            )}
          </div>
        </div>
        <div className="row" style={{ marginTop: 8 }}>{buoc}</div>
      </section>

      {sua && (
        <section className="card">
          <form action={suaThongTin} style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }}>
            <input type="hidden" name="id" value={id} />
            <input name="tieu_de" defaultValue={b.tieu_de ?? ''} placeholder="Tiêu đề" />
            <label>Ngày lập <input name="ngay_lap" type="date" defaultValue={b.ngay_lap} /></label>
            <input name="cong_trinh" defaultValue={b.cong_trinh ?? ''} placeholder="Công trình / địa điểm" />
            <label>Chi phí đi lại <input name="chi_phi_di_lai" type="number" defaultValue={b.chi_phi_di_lai} /></label>
            <label>Hiệu lực (ngày) <input name="hieu_luc_ngay" type="number" defaultValue={b.hieu_luc_ngay} /></label>
            <input name="ghi_chu" defaultValue={b.ghi_chu ?? ''} placeholder="Ghi chú" />
            <label>Mẫu <select name="mau" defaultValue={String(b.mau ?? 1)}><option value="1">Mẫu báo giá 1</option><option value="2">Mẫu báo giá 2</option></select></label>
            {m2 && <input name="cac_khu" defaultValue={khu.join('; ')} placeholder="Các xưởng / khu, cách nhau bằng dấu ; (ví dụ: Xưởng A; Xưởng B; Khu F)" style={{ gridColumn: '1 / -1' }} />}
            <button className="btn">Lưu thông tin</button>
          </form>
        </section>
      )}

      <section className="card">
        <h2>Hạng mục</h2>
        <div className="scroll">
          <table>
            <thead><tr><th>#</th><th>Mã</th><th style={{ minWidth: 280 }}>Diễn giải</th>{m2 && <th>Tần suất</th>}<th>ĐVT</th>{khu.map((k) => <th key={k} className="n">{k}</th>)}<th className="n">{khu.length ? 'Tổng SL' : 'Số lượng'}</th><th className="n">Hệ số</th><th className="n">Đơn giá</th><th className="n">Thành tiền</th>{sua && <th />}</tr></thead>
            <tbody>
              {dong.map((d) => (
                <tr key={d.id}>
                  <td>{d.stt}</td><td className="code">{d.dinh_muc_ma ?? 'Giá cố định'}</td>
                  {sua ? (
                    <td colSpan={1}>
                      <form action={suaDong} id={`f${d.id}`}><input type="hidden" name="id" value={id} /><input type="hidden" name="dong_id" value={d.id} />
                        <input name="dien_giai" defaultValue={d.dien_giai} style={{ width: '100%' }} /></form>
                    </td>
                  ) : <td>{d.dien_giai}</td>}
                  {m2 && <td>{sua ? <input form={`f${d.id}`} name="tan_suat" defaultValue={d.tan_suat ?? ''} placeholder="1 lần/năm 1次/年" style={{ width: 130 }} /> : d.tan_suat}</td>}
                  <td>{sua && !d.dinh_muc_ma ? <input form={`f${d.id}`} name="dvt" defaultValue={d.dvt ?? ''} style={{ width: 90 }} /> : d.dvt}</td>
                  {khu.map((k, j) => (
                    <td key={k} className="n">{sua ? <input form={`f${d.id}`} name="sl_khu" type="number" step="any" min="0" defaultValue={Number(d.sl_khu?.[j] ?? 0)} style={{ width: 64 }} /> : fq(Number(d.sl_khu?.[j] ?? 0))}</td>
                  ))}
                  <td className="n">{sua && !khu.length ? <input form={`f${d.id}`} name="so_luong" type="number" step="any" defaultValue={d.so_luong} style={{ width: 80 }} /> : <>{fq(d.so_luong)}{sua && <input form={`f${d.id}`} type="hidden" name="so_luong" value={d.so_luong} />}</>}</td>
                  <td className="n">{sua ? <input form={`f${d.id}`} name="he_so" type="number" step="any" defaultValue={d.he_so} style={{ width: 70 }} /> : fq(d.he_so)}</td>
                  <td className="n">{sua && !d.dinh_muc_ma ? <input form={`f${d.id}`} name="don_gia" type="number" step="any" defaultValue={d.don_gia} style={{ width: 110 }} /> : fm(d.don_gia)}</td>
                  <td className="n">{fm(d.don_gia * d.he_so * d.so_luong)}</td>
                  {sua && (
                    <td className="row">
                      <button form={`f${d.id}`} className="btn">Lưu</button>
                      <form action={xoaDong}><input type="hidden" name="id" value={id} /><input type="hidden" name="dong_id" value={d.id} /><button className="btn d">Xóa</button></form>
                    </td>
                  )}
                </tr>
              ))}
              <tr><td colSpan={nCot}>Chi phí đi lại</td><td className="n">{fm(b.chi_phi_di_lai)}</td>{sua && <td />}</tr>
              <tr className="tot"><td colSpan={nCot}>Tổng trước thuế</td><td className="n">{fm(tong.truocThue)}</td>{sua && <td />}</tr>
              <tr><td colSpan={nCot}>Thuế GTGT {b.ty_le_vat}%</td><td className="n">{fm(tong.vat)}</td>{sua && <td />}</tr>
              <tr className="tot"><td colSpan={nCot}>Tổng sau thuế</td><td className="n">{fm(tong.sauThue)}</td>{sua && <td />}</tr>
            </tbody>
          </table>
        </div>
        <p><i>Bằng chữ: {soThanhChu(tong.sauThue)}.</i></p>
        {sua && (
          <form action={themDong} className="row">
            <input type="hidden" name="id" value={id} />
            <input name="ma" placeholder="Mã định mức, ví dụ EA.21110" required />
            <button className="btn p">Thêm hạng mục</button>
          </form>
        )}
        {sua && (
          <form action={themDongCoDinh} className="row" style={{ marginTop: 8 }}>
            <input type="hidden" name="id" value={id} />
            <input name="dien_giai" placeholder="Hạng mục giá cố định, ví dụ nhân công vệ sinh tủ điện" required style={{ flex: '2 1 260px' }} />
            <input name="dvt" placeholder="ĐVT" style={{ width: 90 }} />
            <input name="don_gia" type="number" step="any" min="0" placeholder="Đơn giá (đ)" required style={{ width: 140 }} />
            <button className="btn">Thêm dòng giá cố định</button>
          </form>
        )}
        {duocLapBaoGia(vt) && dong.length > 0 && (
          <form action={luuMau} className="row" style={{ marginTop: 8 }}>
            <input type="hidden" name="id" value={id} />
            <input name="ten" placeholder={`Tên mẫu cho ${kh?.ten ?? 'khách hàng'}`} />
            <button className="btn">Lưu thành mẫu của công ty này</button>
          </form>
        )}
      </section>

      <section className="card">
        <h2>Lịch sử</h2>
        <table><tbody>
          {lichSu.map((l, i) => (
            <tr key={i}><td className="mut" style={{ width: 180 }}>{new Date(l.luc).toLocaleString('vi-VN')}</td><td>{HANH_DONG[l.hanh_dong] ?? l.hanh_dong}{l.noi_dung ? `: ${l.noi_dung}` : ''}</td></tr>
          ))}
        </tbody></table>
      </section>
    </>
  );
}
