import { test } from 'node:test';
import assert from 'node:assert/strict';
import { donGia, tongBaoGia, soThanhChu } from './pricing.ts';

test('đơn giá: C = 65% NC, TL = 6% (T + C)', () => {
  const r = donGia(
    [
      { loai: 'VL', tai_nguyen_ma: 'VL1', dinh_muc: 2 },
      { loai: 'NC', tai_nguyen_ma: 'KS4', dinh_muc: 1.5 },
      { loai: 'M', tai_nguyen_ma: 'M1', dinh_muc: 0.5 },
    ],
    { VL1: 1000, KS4: 400000, M1: 200000 },
    { ty_le_chi_phi_chung: 65, ty_le_thu_nhap: 6 },
  );
  assert.equal(r.VL, 2000);
  assert.equal(r.NC, 600000);
  assert.equal(r.M, 100000);
  assert.equal(r.C, 390000);
  assert.equal(r.G, Math.round((2000 + 600000 + 100000 + 390000) * 1.06));
});

test('vật liệu khác cộng theo % trên vật liệu', () => {
  const r = donGia([{ loai: 'VL', tai_nguyen_ma: 'A', dinh_muc: 1 }], { A: 1000 }, { ty_le_chi_phi_chung: 65, ty_le_thu_nhap: 0, vat_lieu_khac_pct: 5 });
  assert.equal(r.VL, 1050);
});

test('tổng báo giá có hệ số, chi phí đi lại và VAT 8%', () => {
  const t = tongBaoGia([{ so_luong: 2, he_so: 1.2, don_gia: 1000000 }], 500000, 8);
  assert.deepEqual(t, { truocThue: 2900000, vat: 232000, sauThue: 3132000 });
});

test('đọc số bằng chữ', () => {
  assert.equal(soThanhChu(0), 'Không đồng');
  assert.equal(soThanhChu(15), 'Mười lăm đồng');
  assert.equal(soThanhChu(105), 'Một trăm linh năm đồng');
  assert.equal(soThanhChu(1250000), 'Một triệu hai trăm năm mươi nghìn đồng');
  assert.equal(soThanhChu(24608757), 'Hai mươi tư triệu sáu trăm linh tám nghìn bảy trăm năm mươi bảy đồng');
  assert.equal(soThanhChu(2001000000), 'Hai tỷ không trăm linh một triệu đồng');
});
