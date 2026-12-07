-- Mẫu báo giá 2: bảng thống kê song ngữ Việt – Trung, số lượng theo từng xưởng/khu
alter table public.bao_gia
  add column mau smallint not null default 1 check (mau in (1, 2)),
  add column cac_khu text[] not null default '{}';   -- tên các xưởng/khu (cột số lượng)

alter table public.bao_gia_dong
  add column tan_suat text,                           -- tần suất kiểm tra, ví dụ "1 lần/năm 1次/年"
  add column sl_khu numeric[] not null default '{}';  -- số lượng theo thứ tự cac_khu; so_luong = tổng

comment on column public.bao_gia_dong.dinh_muc_ma is 'Để trống với dòng giá cố định (đơn giá nhập tay)';
