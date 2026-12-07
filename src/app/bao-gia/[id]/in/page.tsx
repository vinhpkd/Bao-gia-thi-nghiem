import { notFound } from 'next/navigation';
import { taiBaoGia } from '@/lib/bao-gia';
import { fm, fq } from '@/lib/format';
import { soThanhChu } from '@/lib/pricing';
import { NutIn } from './nut-in';

export default async function InBaoGia({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await taiBaoGia(id);
  if (!data) notFound();
  const { b, kh, dong, tong } = data;
  const ngay = new Date(b.duyet_luc ?? b.updated_at);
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
