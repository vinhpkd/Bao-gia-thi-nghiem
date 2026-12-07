import { notFound } from 'next/navigation';
import { taiBaoGia } from '@/lib/bao-gia';
import { fm, fq } from '@/lib/format';
import { soThanhChu } from '@/lib/pricing';
import { NutIn } from './nut-in';
import { tongTheoKhu } from '@/lib/mau2';

export default async function InBaoGia({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await taiBaoGia(id);
  if (!data) notFound();
  const { b, kh, dong, tong } = data;
  const ngay = new Date(b.ngay_lap + 'T00:00');
  if (b.mau === 2) return <Mau2 data={data} ngay={ngay} />;
  return (
    <>
      <div className="khong-in row"><NutIn /><span className="mut">Chọn “Lưu dưới dạng PDF” trong hộp thoại in để có file PDF.</span></div>
      <article className="to-bao-gia">
        <div className="dau">
          <img src="/logo_npsc.png" alt="EVNNPC" />
          <div>
            <b>CÔNG TY DỊCH VỤ ĐIỆN LỰC MIỀN BẮC</b>
            <div style={{ fontSize: 12 }}>Chi nhánh Tổng công ty Điện lực miền Bắc</div>
          </div>
        </div>
        <p style={{ textAlign: 'right' }}><i>Hà Nội, ngày {ngay.getDate()} tháng {ngay.getMonth() + 1} năm {ngay.getFullYear()}</i></p>
        <h2 style={{ textAlign: 'center' }}>BẢNG BÁO GIÁ</h2>
        <p style={{ textAlign: 'center' }}>Số: {b.so}{b.tieu_de ? ` · ${b.tieu_de}` : ''}</p>
        <p>Kính gửi: <b>{kh?.ten}</b>{kh?.dia_chi ? <><br />Địa chỉ: {kh.dia_chi}</> : null}{kh?.ma_so_thue ? <><br />Mã số thuế: {kh.ma_so_thue}</> : null}</p>
        {b.cong_trinh && <p>Công trình: {b.cong_trinh}</p>}
        <p>Công ty Dịch vụ Điện lực miền Bắc trân trọng gửi Quý khách báo giá công tác thí nghiệm như sau:</p>
        <table>
          <thead><tr><th>TT</th><th>Nội dung công việc</th><th>ĐVT</th><th className="n">Số lượng</th><th className="n">Đơn giá (đ)</th><th className="n">Thành tiền (đ)</th></tr></thead>
          <tbody>
            {dong.map((d) => (
              <tr key={d.id}><td>{d.stt}</td><td>{d.dien_giai}</td><td>{d.dvt}</td><td className="n">{fq(d.so_luong)}</td><td className="n">{fm(d.don_gia * d.he_so)}</td><td className="n">{fm(d.don_gia * d.he_so * d.so_luong)}</td></tr>
            ))}
            {Number(b.chi_phi_di_lai) > 0 && <tr><td /><td>Chi phí đi lại</td><td /><td /><td /><td className="n">{fm(b.chi_phi_di_lai)}</td></tr>}
            <tr className="tot"><td colSpan={5}>Cộng trước thuế</td><td className="n">{fm(tong.truocThue)}</td></tr>
            <tr><td colSpan={5}>Thuế GTGT {b.ty_le_vat}%</td><td className="n">{fm(tong.vat)}</td></tr>
            <tr className="tot"><td colSpan={5}>Tổng cộng</td><td className="n">{fm(tong.sauThue)}</td></tr>
          </tbody>
        </table>
        <p><i>Bằng chữ: {soThanhChu(tong.sauThue)}.</i></p>
        <p>Báo giá có hiệu lực {b.hieu_luc_ngay} ngày kể từ ngày phát hành.{b.ghi_chu ? ` ${b.ghi_chu}` : ''}</p>
        <div className="ky"><div><b>KHÁCH HÀNG</b></div><div><b>CÔNG TY DỊCH VỤ ĐIỆN LỰC MIỀN BẮC</b></div></div>
      </article>
    </>
  );
}

type DuLieu = NonNullable<Awaited<ReturnType<typeof taiBaoGia>>>;

/** Mẫu báo giá 2: bảng thống kê song ngữ Việt – Trung theo từng xưởng/khu, khổ A4 ngang. */
function Mau2({ data, ngay }: { data: DuLieu; ngay: Date }) {
  const { b, kh, dong, tong } = data;
  const khu = (b.cac_khu ?? []) as string[];
  const tongKhu = tongTheoKhu(khu.length, dong);
  const diLai = Number(b.chi_phi_di_lai) > 0;
  const nCot = 7 + khu.length;
  const th = (vi: string, zh: string, rs = 2) => <th rowSpan={rs}>{zh}<br />{vi}</th>;
  return (
    <>
      <div className="khong-in row"><NutIn /><span className="mut">Chọn “Lưu dưới dạng PDF” trong hộp thoại in để có file PDF (khổ ngang).</span></div>
      <article className="to-bao-gia ngang mau2">
        <div className="dau">
          <img src="/logo_npsc.png" alt="EVNNPC" />
          <div>
            <div style={{ fontSize: 12 }}>TỔNG CÔNG TY ĐIỆN LỰC MIỀN BẮC</div>
            <b>CÔNG TY DỊCH VỤ ĐIỆN LỰC MIỀN BẮC</b>
            <div style={{ fontSize: 12 }}>Đ/c: Số 2 Khu VP1 - Bán đảo Linh Đàm - P. Hoàng Liệt - TP. Hà Nội</div>
          </div>
        </div>
        <h2 style={{ textAlign: 'center', marginBottom: 2 }}>BÁO GIÁ / 报价</h2>
        <p style={{ textAlign: 'center', margin: 0 }}>Số: {b.so}</p>
        {b.tieu_de && <p style={{ textAlign: 'center', fontWeight: 700, whiteSpace: 'pre-line' }}>{b.tieu_de}</p>}
        <p>Khách hàng / 客户: <b>{kh?.ten}</b>{kh?.dia_chi ? ` · ${kh.dia_chi}` : ''}</p>
        {b.cong_trinh && <p>Công trình / 工程: {b.cong_trinh}</p>}
        <table>
          <thead>
            <tr>
              {th('STT', '序號')}{th('Tên thiết bị kiểm tra', '檢測設備名稱')}{th('Tần suất kiểm tra', '檢測頻率')}{th('Tổng số lượng', '數量合計')}{th('Đơn vị tính', '度量单位')}
              {khu.length > 0 && <th colSpan={khu.length}>各廠區數量<br />Số lượng các xưởng</th>}
              {th('Đơn giá/thiết bị', '單價/設備')}{th('Tổng giá', '總價格')}
            </tr>
            <tr>{khu.map((k) => <th key={k}>{k}</th>)}</tr>
          </thead>
          <tbody>
            {dong.map((d) => (
              <tr key={d.id}>
                <td>{d.stt}</td><td style={{ whiteSpace: 'pre-line' }}>{d.dien_giai}</td><td>{d.tan_suat}</td><td className="n">{fq(d.so_luong)}</td><td style={{ whiteSpace: 'pre-line' }}>{d.dvt}</td>
                {khu.map((k, j) => <td key={k} className="n">{fq(Number(d.sl_khu?.[j] ?? 0))}</td>)}
                <td className="n">{fm(d.don_gia * d.he_so)}</td><td className="n">{fm(d.don_gia * d.he_so * d.so_luong)}</td>
              </tr>
            ))}
            {diLai && (
              <tr><td>{dong.length + 1}</td><td>Chi phí đi lại 調遣費</td><td /><td className="n">1</td><td>Trọn gói 全套</td>{khu.map((k) => <td key={k} />)}<td className="n">{fm(b.chi_phi_di_lai)}</td><td className="n">{fm(b.chi_phi_di_lai)}</td></tr>
            )}
            <tr className="tot">
              <td colSpan={3}>TỔNG CỘNG 合計</td><td className="n">{fq(dong.reduce((s, d) => s + d.so_luong, 0))}</td><td />
              {tongKhu.map((v, j) => <td key={j} className="n">{fq(v)}</td>)}<td /><td className="n">{fm(tong.truocThue)}</td>
            </tr>
            <tr><td colSpan={nCot - 1}>Thuế GTGT {b.ty_le_vat}% 增值税</td><td className="n">{fm(tong.vat)}</td></tr>
            <tr className="tot"><td colSpan={nCot - 1}>Tổng giá sau thuế 含税总价</td><td className="n">{fm(tong.sauThue)}</td></tr>
          </tbody>
        </table>
        <p><i>Bằng chữ: {soThanhChu(tong.sauThue)}.</i></p>
        {b.ghi_chu && <p>{b.ghi_chu}</p>}
        <div className="ky">
          <div />
          <div>
            <i>Hà Nội, ngày {String(ngay.getDate()).padStart(2, '0')} tháng {ngay.getMonth() + 1} năm {ngay.getFullYear()}</i>
            <div><b>KT. GIÁM ĐỐC / 代署长</b></div>
            <div><b>PHÓ GIÁM ĐỐC / 副总监</b></div>
          </div>
        </div>
      </article>
    </>
  );
}
