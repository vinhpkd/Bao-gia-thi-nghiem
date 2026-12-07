// Tạo supabase/seed.sql từ data/dinh_muc_tt05.json.
// Giá tài nguyên KHÔNG nằm trong repo: nếu có file giá (mặc định data/gia_tai_nguyen.local.json,
// dạng {"prices": {"VL221": [kv1, kv2, kv3], ...}}) thì tạo thêm 3 bảng giá KV1–KV3.
//   node scripts/tao-seed.mjs [duong_dan_file_gia]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const D = JSON.parse(readFileSync(new URL('../data/dinh_muc_tt05.json', import.meta.url), 'utf8'));
const giaPath = process.argv[2] ?? new URL('../data/gia_tai_nguyen.local.json', import.meta.url).pathname;

const q = (v) => (v === null || v === undefined || v === '' ? 'null' : `'${String(v).replace(/'/g, "''")}'`);
const out = ['-- Tạo tự động bởi scripts/tao-seed.mjs. Không sửa tay.', 'begin;'];

// Tài nguyên: loại lấy theo lần xuất hiện đầu tiên trong định mức
const loai = {};
for (const n of D.norms) for (const k of n.k) loai[k.r] ??= k.t;
for (const n of D.norms) for (const k of n.k) if (k.r && !D.resources[k.r]) D.resources[k.r] = { n: k.n, u: k.u };
out.push('insert into public.tai_nguyen (ma, ten, dvt, loai) values');
out.push(
  Object.entries(D.resources)
    .filter(([ma]) => loai[ma])
    .map(([ma, r]) => `(${q(ma)}, ${q(r.n)}, ${q(r.u)}, ${q(loai[ma])})`)
    .join(',\n') + '\non conflict (ma) do update set ten = excluded.ten, dvt = excluded.dvt, loai = excluded.loai;',
);

out.push('insert into public.dinh_muc (ma, ten, dvt, nhom, vat_lieu_khac_pct) values');
out.push(
  D.norms
    .map((n) => `(${q(n.c)}, ${q(n.n)}, ${q(n.u)}, ${q(n.g)}, ${n.vlk ?? 0})`)
    .join(',\n') +
    '\non conflict (ma) do update set ten = excluded.ten, dvt = excluded.dvt, nhom = excluded.nhom, vat_lieu_khac_pct = excluded.vat_lieu_khac_pct;',
);

out.push('delete from public.dinh_muc_hao_phi;');
out.push('insert into public.dinh_muc_hao_phi (dinh_muc_ma, stt, tai_nguyen_ma, ten_hien_thi, dvt, loai, dinh_muc) values');
const rows = [];
for (const n of D.norms)
  n.k.filter((k) => k.q && k.r).forEach((k, i) => rows.push(`(${q(n.c)}, ${i + 1}, ${q(k.r)}, ${q(k.n)}, ${q(k.u)}, ${q(k.t)}, ${k.q})`));
out.push(rows.join(',\n') + ';');

if (existsSync(giaPath)) {
  const { prices } = JSON.parse(readFileSync(giaPath, 'utf8'));
  for (const [i, kv] of ['KV1', 'KV2', 'KV3'].entries()) {
    const id = `00000000-0000-0000-0000-00000000000${i + 1}`;
    out.push(
      `insert into public.bang_gia (id, ten, khu_vuc, hieu_luc_tu) values ('${id}', 'Đơn giá mẫu ${kv}', '${kv}', '2026-01-01') on conflict (id) do nothing;`,
    );
    const vals = Object.entries(prices)
      .filter(([ma, p]) => loai[ma] && p[i])
      .map(([ma, p]) => `('${id}', ${q(ma)}, ${p[i]})`);
    if (vals.length)
      out.push(
        'insert into public.gia_tai_nguyen (bang_gia_id, tai_nguyen_ma, don_gia) values\n' +
          vals.join(',\n') +
          '\non conflict (bang_gia_id, tai_nguyen_ma) do update set don_gia = excluded.don_gia;',
      );
  }
  console.log('Đã thêm 3 bảng giá mẫu từ', giaPath);
} else {
  console.log('Không có file giá, chỉ tạo định mức. Nhập đơn giá trong ứng dụng hoặc chạy lại với file giá.');
}

out.push('commit;');
writeFileSync(new URL('../supabase/seed.sql', import.meta.url), out.join('\n') + '\n');
console.log(`Đã ghi supabase/seed.sql: ${D.norms.length} mã định mức, ${rows.length} dòng hao phí`);
