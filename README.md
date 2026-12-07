# Báo giá Thí nghiệm NPSC

Ứng dụng web (cài được lên điện thoại dạng PWA) cho Công ty Dịch vụ Điện lực miền Bắc. Ứng dụng gồm:

- **Tra cứu định mức thí nghiệm** theo TT 05/2023/TT-BCT, với 513 mã từ EA đến EI.
- **Đơn giá theo phiên bản**: mỗi bảng giá gắn với một khu vực, một đơn vị và một thời gian hiệu lực. Đơn giá công tác được tính tự động.
- **Báo giá** cho khách hàng:
  - Chọn 1 trong 2 mẫu khi tạo: **Mẫu báo giá 1** (báo giá dịch vụ thí nghiệm tiếng Việt) hoặc **Mẫu báo giá 2** (bảng thống kê song ngữ Việt – Trung theo từng xưởng/khu: tần suất kiểm tra, số lượng từng xưởng, tổng số lượng, đơn giá/thiết bị, tổng giá; in khổ ngang). Có thể thêm dòng giá cố định (đơn giá nhập tay).
  - Mỗi báo giá có **đơn giá riêng**. Ngay sau khi tạo báo giá, màn hình đơn giá riêng mở ra để nhập file đơn giá vật liệu, nhân công, máy của tỉnh (một hoặc nhiều file PDF, Excel, CSV, có thể tách riêng vật liệu, nhân công, máy; tự khớp theo mã hoặc tên), sao chép tự động từ một bảng giá có sẵn, hoặc nhập thủ công.
  - Ngày lập báo giá sửa được. Admin được xóa báo giá.
  - Duyệt 1 cấp và lưu lịch sử thao tác.
  - In hoặc lưu thành PDF, xuất Excel.
  - Lưu mẫu báo giá theo từng công ty khách hàng.
- **Phân quyền**: admin (tối đa 3 người), nhân viên báo giá, chỉ xem, khách hàng. Khách hàng chỉ thấy báo giá đã gửi cho công ty mình và không thấy giá tài nguyên.

Công nghệ dùng: Next.js 16 (App Router), Supabase (Postgres, Auth, phân quyền theo dòng RLS) và Vercel.

## Công thức đơn giá

```
VL, NC, M = Σ (định mức hao phí × giá tài nguyên của bảng giá)   (VL cộng thêm % vật liệu khác nếu có)
C  = 65% × NC                       (chi phí chung, chỉnh theo bảng giá)
TL = 6% × (VL + NC + M + C)         (thu nhập chịu thuế tính trước)
Đơn giá trước thuế = VL + NC + M + C + TL
Báo giá: Σ (đơn giá × hệ số × số lượng) + chi phí đi lại, rồi cộng VAT 8%
```

Công thức này nằm ở hai chỗ:
- `src/lib/pricing.ts`, có test kèm theo.
- View `v_don_gia` trong cơ sở dữ liệu.

## Cài đặt

1. Tạo project tại [supabase.com](https://supabase.com).
2. Mở **SQL Editor** và chạy lần lượt:
   - `supabase/migrations/0001_init.sql`: tạo bảng, hàm và quyền.
   - `supabase/migrations/0002_mau_bao_gia_2.sql`: thêm mẫu báo giá 2.
   - `supabase/seed.sql`: nạp 513 mã định mức và hao phí.
3. Nạp giá tài nguyên. Repo không chứa giá nội bộ. Có hai cách:
   - Tạo bảng giá và nhập giá trong trang **Đơn giá**.
   - Hoặc đặt file `data/gia_tai_nguyen.local.json` (dạng `{"prices": {"VL221": [kv1, kv2, kv3]}}`, file này không được commit), chạy `npm run seed`, rồi chạy lại `supabase/seed.sql`.
4. Tạo tài khoản trong **Authentication > Users**. Sau đó đặt vai trò trong bảng `profiles`. Ví dụ:
   ```sql
   update profiles set vai_tro = 'admin' where id = (select id from auth.users where email = 'ten@npsc.vn');
   ```
   Tài khoản khách hàng cần thêm `cong_ty_kh_id`.
5. Chạy trên máy:
   ```bash
   cp .env.example .env.local   # điền URL và anon key của Supabase
   npm install
   npm run dev
   ```
6. Triển khai: import repo vào Vercel và khai báo 2 biến môi trường như trong `.env.example`.

## Cấu trúc thư mục

| Đường dẫn | Nội dung |
|---|---|
| `data/dinh_muc_tt05.json` | Bộ định mức TT 05 đã đối chiếu, là nguồn để tạo `seed.sql` |
| `supabase/migrations/` | Lược đồ dữ liệu, RLS, hàm `chuyen_trang_thai` (luồng duyệt) |
| `src/app/dinh-muc` | Tra cứu định mức và đơn giá |
| `src/app/bao-gia` | Danh sách, chi tiết, in PDF (`/in`), xuất Excel (`/excel`) |
| `src/app/don-gia` | Bảng giá theo phiên bản, sửa giá tài nguyên |
| `src/app/khach-hang` | Công ty khách hàng và mẫu báo giá |

## Luồng báo giá

Nháp → Chờ duyệt → Đã duyệt (hoặc Trả lại) → Đã gửi khách → Khách chấp nhận hoặc từ chối.

- Chỉ admin được duyệt.
- Chỉ sửa được báo giá khi còn ở trạng thái nháp hoặc bị trả lại.
- Mỗi lần chuyển trạng thái được ghi vào lịch sử.

## Việc tiếp theo

- Gửi email báo giá, dùng Resend hoặc SMTP của công ty.
- Tạo bản sửa đổi của báo giá đã gửi.
- Giao diện quản lý người dùng cho admin.
- Lập dự toán thí nghiệm. Phần này dùng lại định mức và bảng giá, thêm chi phí lán trại 1,2%, chi phí trực tiếp khác 2% và hệ số dòng.
