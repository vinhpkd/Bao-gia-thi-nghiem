-- Báo giá thí nghiệm NPSC: lược đồ dữ liệu ban đầu
-- Vai trò: admin (tối đa 3), nhan_vien (lập báo giá), chi_xem, khach_hang

create extension if not exists pg_trgm;

-- ---------- Người dùng và vai trò ----------
create type public.vai_tro as enum ('admin', 'nhan_vien', 'chi_xem', 'khach_hang');

create table public.cong_ty_kh (
  id uuid primary key default gen_random_uuid(),
  ten text not null,
  ma_so_thue text,
  dia_chi text,
  nguoi_lien_he text,
  email text,
  dien_thoai text,
  created_at timestamptz not null default now()
);
create index cong_ty_kh_ten_trgm on public.cong_ty_kh using gin (ten gin_trgm_ops);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  ho_ten text,
  vai_tro public.vai_tro not null default 'chi_xem',
  -- chỉ dùng khi vai_tro = khach_hang: khách chỉ thấy báo giá của công ty mình
  cong_ty_kh_id uuid references public.cong_ty_kh (id),
  created_at timestamptz not null default now(),
  constraint kh_phai_co_cong_ty check (vai_tro <> 'khach_hang' or cong_ty_kh_id is not null)
);

-- Giới hạn tối đa 3 admin
create function public.gioi_han_admin() returns trigger language plpgsql as $$
begin
  if new.vai_tro = 'admin' and (select count(*) from public.profiles where vai_tro = 'admin' and id <> new.id) >= 3 then
    raise exception 'Chỉ được có tối đa 3 tài khoản admin';
  end if;
  return new;
end $$;
create trigger trg_gioi_han_admin before insert or update of vai_tro on public.profiles
  for each row execute function public.gioi_han_admin();

-- Tạo profile khi có tài khoản mới (mặc định chỉ xem, admin nâng quyền sau)
create function public.tao_profile() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, ho_ten) values (new.id, coalesce(new.raw_user_meta_data ->> 'ho_ten', new.email));
  return new;
end $$;
create trigger trg_tao_profile after insert on auth.users for each row execute function public.tao_profile();

create function public.vai_tro_hien_tai() returns public.vai_tro language sql stable security definer set search_path = public as $$
  select vai_tro from public.profiles where id = auth.uid()
$$;
create function public.cong_ty_hien_tai() returns uuid language sql stable security definer set search_path = public as $$
  select cong_ty_kh_id from public.profiles where id = auth.uid()
$$;
create function public.la_noi_bo() returns boolean language sql stable as $$
  select public.vai_tro_hien_tai() in ('admin', 'nhan_vien', 'chi_xem')
$$;
create function public.duoc_lap_bao_gia() returns boolean language sql stable as $$
  select public.vai_tro_hien_tai() in ('admin', 'nhan_vien')
$$;

-- ---------- Định mức (TT 05/2023/TT-BCT) ----------
create table public.tai_nguyen (
  ma text primary key,              -- vd VL221, KS4, M203.0025
  ten text not null,
  dvt text,
  loai text not null check (loai in ('VL', 'NC', 'M'))
);

create table public.dinh_muc (
  ma text primary key,              -- vd EA.21110
  ten text not null,
  dvt text,
  nhom text,                        -- tên bảng mức
  vat_lieu_khac_pct numeric not null default 0,
  nguon text not null default 'TT 05/2023/TT-BCT'
);
create index dinh_muc_ten_trgm on public.dinh_muc using gin (ten gin_trgm_ops);

create table public.dinh_muc_hao_phi (
  dinh_muc_ma text not null references public.dinh_muc (ma) on delete cascade,
  stt int not null,
  tai_nguyen_ma text not null references public.tai_nguyen (ma),
  ten_hien_thi text,
  dvt text,
  loai text not null check (loai in ('VL', 'NC', 'M')),
  dinh_muc numeric not null,
  primary key (dinh_muc_ma, stt)
);

-- ---------- Đơn giá theo phiên bản (thời gian / khu vực / đơn vị) ----------
create table public.bang_gia (
  id uuid primary key default gen_random_uuid(),
  ten text not null,                -- vd "Đơn giá KV1 - Thanh Hóa 2026"
  khu_vuc text not null,            -- KV1, KV2, KV3...
  don_vi text not null default 'NPSC', -- đơn vị áp dụng (chi nhánh, xí nghiệp)
  hieu_luc_tu date not null,
  hieu_luc_den date,
  ty_le_chi_phi_chung numeric not null default 65,  -- % trên nhân công
  ty_le_thu_nhap numeric not null default 6,        -- % trên (T + C)
  ty_le_vat numeric not null default 8,
  ghi_chu text,
  created_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);

create table public.gia_tai_nguyen (
  bang_gia_id uuid not null references public.bang_gia (id) on delete cascade,
  tai_nguyen_ma text not null references public.tai_nguyen (ma),
  don_gia numeric not null,
  primary key (bang_gia_id, tai_nguyen_ma)
);

-- Đơn giá công tác tính sẵn cho một bảng giá
create view public.v_don_gia with (security_invoker = true) as
with s as (
  select bg.id as bang_gia_id, hp.dinh_muc_ma, hp.loai, sum(hp.dinh_muc * coalesce(g.don_gia, 0)) as tien
  from public.bang_gia bg
  cross join public.dinh_muc_hao_phi hp
  left join public.gia_tai_nguyen g on g.bang_gia_id = bg.id and g.tai_nguyen_ma = hp.tai_nguyen_ma
  group by bg.id, hp.dinh_muc_ma, hp.loai
), p as (
  select bang_gia_id, dinh_muc_ma,
    coalesce(sum(tien) filter (where loai = 'VL'), 0) as vl,
    coalesce(sum(tien) filter (where loai = 'NC'), 0) as nc,
    coalesce(sum(tien) filter (where loai = 'M'), 0) as m
  from s group by bang_gia_id, dinh_muc_ma
)
select p.bang_gia_id, p.dinh_muc_ma,
  p.vl * (1 + dm.vat_lieu_khac_pct / 100) as vl, p.nc, p.m,
  p.nc * bg.ty_le_chi_phi_chung / 100 as chi_phi_chung,
  round((p.vl * (1 + dm.vat_lieu_khac_pct / 100) + p.nc + p.m + p.nc * bg.ty_le_chi_phi_chung / 100) * (1 + bg.ty_le_thu_nhap / 100)) as don_gia
from p
join public.bang_gia bg on bg.id = p.bang_gia_id
join public.dinh_muc dm on dm.ma = p.dinh_muc_ma;

-- ---------- Báo giá ----------
create type public.trang_thai_bg as enum ('nhap', 'cho_duyet', 'da_duyet', 'tra_lai', 'da_gui', 'kh_chap_nhan', 'kh_tu_choi');

create table public.bao_gia (
  id uuid primary key default gen_random_uuid(),
  so text unique not null,
  cong_ty_kh_id uuid not null references public.cong_ty_kh (id),
  bang_gia_id uuid not null references public.bang_gia (id),
  tieu_de text,
  cong_trinh text,
  hieu_luc_ngay int not null default 30,
  chi_phi_di_lai numeric not null default 0,
  ty_le_vat numeric not null default 8,  -- chốt từ bảng giá khi tạo
  ngay_lap date not null default current_date,  -- ngày in trên báo giá, sửa được
  nguon_gia text,                        -- mô tả nguồn đơn giá riêng (file tỉnh, nhập tay...)
  ghi_chu text,
  trang_thai public.trang_thai_bg not null default 'nhap',
  phien_ban int not null default 1,
  bao_gia_goc_id uuid references public.bao_gia (id),
  nguoi_lap uuid references auth.users (id) default auth.uid(),
  nguoi_duyet uuid references auth.users (id),
  duyet_luc timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index bao_gia_cong_ty on public.bao_gia (cong_ty_kh_id);

create table public.bao_gia_dong (
  id uuid primary key default gen_random_uuid(),
  bao_gia_id uuid not null references public.bao_gia (id) on delete cascade,
  stt int not null,
  dinh_muc_ma text references public.dinh_muc (ma),
  dien_giai text not null,
  dvt text,
  so_luong numeric not null default 1,
  he_so numeric not null default 1,
  don_gia numeric not null,         -- chốt tại thời điểm lập, không đổi khi bảng giá đổi
  unique (bao_gia_id, stt)
);

create table public.bao_gia_lich_su (
  id bigint generated always as identity primary key,
  bao_gia_id uuid not null references public.bao_gia (id) on delete cascade,
  nguoi uuid references auth.users (id) default auth.uid(),
  hanh_dong text not null,          -- tao, sua, gui_duyet, duyet, tra_lai, gui_kh, kh_chap_nhan, kh_tu_choi, xuat_pdf, xuat_excel, gui_email
  noi_dung text,
  luc timestamptz not null default now()
);

-- Đơn giá riêng của từng báo giá (ghi đè giá của bảng giá chung cho báo giá đó)
create table public.bao_gia_gia (
  bao_gia_id uuid not null references public.bao_gia (id) on delete cascade,
  tai_nguyen_ma text not null references public.tai_nguyen (ma),
  don_gia numeric not null,
  primary key (bao_gia_id, tai_nguyen_ma)
);

-- Mẫu báo giá lưu theo công ty khách hàng
create table public.mau_bao_gia (
  id uuid primary key default gen_random_uuid(),
  cong_ty_kh_id uuid references public.cong_ty_kh (id),
  ten text not null,
  dong jsonb not null default '[]',  -- [{dinh_muc_ma, dien_giai, so_luong, he_so}]
  created_by uuid references auth.users (id) default auth.uid(),
  created_at timestamptz not null default now()
);

-- Chuyển trạng thái hợp lệ (duyệt 1 cấp) và ghi lịch sử
create function public.chuyen_trang_thai(p_id uuid, p_den public.trang_thai_bg, p_ghi_chu text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_tu public.trang_thai_bg;
  v_vt public.vai_tro := public.vai_tro_hien_tai();
  v_kh uuid;
begin
  select trang_thai, cong_ty_kh_id into v_tu, v_kh from bao_gia where id = p_id for update;
  if not found then raise exception 'Không tìm thấy báo giá'; end if;
  if not (
    (v_tu in ('nhap', 'tra_lai') and p_den = 'cho_duyet' and v_vt in ('admin', 'nhan_vien')) or
    (v_tu = 'cho_duyet' and p_den in ('da_duyet', 'tra_lai') and v_vt = 'admin') or
    (v_tu = 'da_duyet' and p_den = 'da_gui' and v_vt in ('admin', 'nhan_vien')) or
    (v_tu = 'da_gui' and p_den in ('kh_chap_nhan', 'kh_tu_choi') and
      (v_vt in ('admin', 'nhan_vien') or (v_vt = 'khach_hang' and v_kh = public.cong_ty_hien_tai())))
  ) then
    raise exception 'Không được chuyển từ % sang % với vai trò %', v_tu, p_den, v_vt;
  end if;
  update bao_gia set trang_thai = p_den, updated_at = now(),
    nguoi_duyet = case when p_den = 'da_duyet' then auth.uid() else nguoi_duyet end,
    duyet_luc = case when p_den = 'da_duyet' then now() else duyet_luc end
  where id = p_id;
  insert into bao_gia_lich_su (bao_gia_id, hanh_dong, noi_dung) values (p_id, p_den::text, p_ghi_chu);
end $$;

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.cong_ty_kh enable row level security;
alter table public.tai_nguyen enable row level security;
alter table public.dinh_muc enable row level security;
alter table public.dinh_muc_hao_phi enable row level security;
alter table public.bang_gia enable row level security;
alter table public.gia_tai_nguyen enable row level security;
alter table public.bao_gia enable row level security;
alter table public.bao_gia_dong enable row level security;
alter table public.bao_gia_lich_su enable row level security;
alter table public.mau_bao_gia enable row level security;
alter table public.bao_gia_gia enable row level security;

-- profiles: tự xem mình; nội bộ xem tất cả; chỉ admin sửa
create policy profiles_doc on public.profiles for select using (id = auth.uid() or public.la_noi_bo());
create policy profiles_admin on public.profiles for update using (public.vai_tro_hien_tai() = 'admin');

-- Định mức và tài nguyên: mọi người đăng nhập được xem; admin sửa
create policy tn_doc on public.tai_nguyen for select using (auth.uid() is not null);
create policy dm_doc on public.dinh_muc for select using (auth.uid() is not null);
create policy hp_doc on public.dinh_muc_hao_phi for select using (auth.uid() is not null);
create policy tn_admin on public.tai_nguyen for all using (public.vai_tro_hien_tai() = 'admin') with check (public.vai_tro_hien_tai() = 'admin');
create policy dm_admin on public.dinh_muc for all using (public.vai_tro_hien_tai() = 'admin') with check (public.vai_tro_hien_tai() = 'admin');
create policy hp_admin on public.dinh_muc_hao_phi for all using (public.vai_tro_hien_tai() = 'admin') with check (public.vai_tro_hien_tai() = 'admin');

-- Bảng giá: nội bộ xem; admin sửa. Khách hàng không xem giá tài nguyên.
create policy bg_doc on public.bang_gia for select using (public.la_noi_bo());
create policy bg_admin on public.bang_gia for all using (public.vai_tro_hien_tai() = 'admin') with check (public.vai_tro_hien_tai() = 'admin');
create policy gtn_doc on public.gia_tai_nguyen for select using (public.la_noi_bo());
create policy gtn_admin on public.gia_tai_nguyen for all using (public.vai_tro_hien_tai() = 'admin') with check (public.vai_tro_hien_tai() = 'admin');

-- Công ty khách hàng: nội bộ xem; người lập báo giá thêm/sửa; khách xem công ty mình
create policy ct_doc on public.cong_ty_kh for select using (public.la_noi_bo() or id = public.cong_ty_hien_tai());
create policy ct_ghi on public.cong_ty_kh for insert with check (public.duoc_lap_bao_gia());
create policy ct_sua on public.cong_ty_kh for update using (public.duoc_lap_bao_gia());

-- Báo giá: nội bộ xem tất cả; khách chỉ xem báo giá đã gửi của công ty mình
create policy bgia_doc on public.bao_gia for select using (
  public.la_noi_bo() or (cong_ty_kh_id = public.cong_ty_hien_tai() and trang_thai in ('da_gui', 'kh_chap_nhan', 'kh_tu_choi')));
create policy bgia_tao on public.bao_gia for insert with check (public.duoc_lap_bao_gia() and trang_thai = 'nhap');
-- chỉ sửa nội dung khi còn nháp hoặc bị trả lại; đổi trạng thái qua hàm chuyen_trang_thai
create policy bgia_sua on public.bao_gia for update
  using (public.duoc_lap_bao_gia() and trang_thai in ('nhap', 'tra_lai'))
  with check (trang_thai in ('nhap', 'tra_lai'));

-- chỉ admin được xóa báo giá
create policy bgia_xoa on public.bao_gia for delete using (public.vai_tro_hien_tai() = 'admin');

create policy bggia_doc on public.bao_gia_gia for select using (public.la_noi_bo());
create policy bggia_ghi on public.bao_gia_gia for all
  using (exists (select 1 from public.bao_gia b where b.id = bao_gia_id and b.trang_thai in ('nhap', 'tra_lai') and public.duoc_lap_bao_gia()))
  with check (exists (select 1 from public.bao_gia b where b.id = bao_gia_id and b.trang_thai in ('nhap', 'tra_lai') and public.duoc_lap_bao_gia()));

create policy dong_doc on public.bao_gia_dong for select using (exists (select 1 from public.bao_gia b where b.id = bao_gia_id));
create policy dong_ghi on public.bao_gia_dong for all
  using (exists (select 1 from public.bao_gia b where b.id = bao_gia_id and b.trang_thai in ('nhap', 'tra_lai') and public.duoc_lap_bao_gia()))
  with check (exists (select 1 from public.bao_gia b where b.id = bao_gia_id and b.trang_thai in ('nhap', 'tra_lai') and public.duoc_lap_bao_gia()));

create policy ls_doc on public.bao_gia_lich_su for select using (exists (select 1 from public.bao_gia b where b.id = bao_gia_id));
create policy ls_ghi on public.bao_gia_lich_su for insert with check (
  nguoi = auth.uid() and exists (select 1 from public.bao_gia b where b.id = bao_gia_id));

create policy mau_doc on public.mau_bao_gia for select using (public.la_noi_bo());
create policy mau_ghi on public.mau_bao_gia for all using (public.duoc_lap_bao_gia()) with check (public.duoc_lap_bao_gia());

grant execute on function public.chuyen_trang_thai(uuid, public.trang_thai_bg, text) to authenticated;
