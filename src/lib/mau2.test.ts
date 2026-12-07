import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tachKhu, doiKhu, tong, tongTheoKhu } from './mau2.ts';

test('tách danh sách xưởng', () => {
  assert.deepEqual(tachKhu(' Xưởng A; Xưởng B ;\nKhu F;; '), ['Xưởng A', 'Xưởng B', 'Khu F']);
});

test('đổi xưởng giữ số lượng theo tên', () => {
  assert.deepEqual(doiKhu(['A', 'B', 'C'], ['C', 'A'], [1, 2, 3]), [3, 1]);
  assert.deepEqual(doiKhu(['A', 'B'], ['A', 'B', 'D'], [1, 2]), [1, 2, 0]);
  assert.deepEqual(doiKhu(['A', 'B'], ['A', 'B2'], [1, 2]), [1, 2]); // đổi tên tại chỗ
  assert.deepEqual(doiKhu([], ['A'], []), [0]);
});

test('tổng', () => {
  assert.equal(tong([1, '2', 3.5]), 6.5);
  assert.deepEqual(tongTheoKhu(2, [{ sl_khu: [1, 2] }, { sl_khu: ['3'] }, {}]), [4, 2]);
});
