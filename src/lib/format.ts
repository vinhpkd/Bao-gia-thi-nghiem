export const fm = (n: number | null | undefined) => Math.round(Number(n ?? 0)).toLocaleString('vi-VN');
export const fq = (n: number | null | undefined) => Number(n ?? 0).toLocaleString('vi-VN', { maximumFractionDigits: 3 });
export const TRANG_THAI: Record<string, string> = {
  nhap: 'Nháp', cho_duyet: 'Chờ duyệt', da_duyet: 'Đã duyệt', tra_lai: 'Trả lại',
  da_gui: 'Đã gửi khách', kh_chap_nhan: 'Khách chấp nhận', kh_tu_choi: 'Khách từ chối',
};
export const CHUONG: Record<string, string> = {
  EA: 'I. Máy phát, động cơ, máy biến áp lực', EB: 'II. Khí cụ điện, trang bị điện', EC: 'III. Chống sét van, tiếp đất',
  ED: 'IV. Rơ le bảo vệ, tự động', EE: 'V. Thiết bị đo lường điện', EF: 'VI. Thiết bị đo lường nhiệt',
  EG: 'VII. Mạch điều khiển, đo lường, bảo vệ, tín hiệu', EH: 'VIII. Mẫu hóa', EI: 'IX. Tổ hợp phục vụ thí nghiệm',
};
