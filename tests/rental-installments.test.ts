import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installmentEndMonth } from '../src/lib/rental-installments';

test('Parcelas mensais incluem a primeira competência e atravessam anos sem depender dos dias', () => {
  assert.equal(installmentEndMonth('2026-12', 1), '2026-12');
  assert.equal(installmentEndMonth('2026-12', 3), '2027-02');
  assert.equal(installmentEndMonth('2028-02', 12), '2029-01');
  assert.equal(installmentEndMonth('2026-01', 120), '2035-12');
});

test('Parcelamento rejeita competências e quantidades inválidas ou fim fora do limite', () => {
  for (const month of ['', '2026-13', '2026-00', '2026-1', '1899-12', '2200-01']) assert.throws(() => installmentEndMonth(month, 2));
  for (const count of [0, -1, 1.5, NaN, Infinity, 121]) assert.throws(() => installmentEndMonth('2026-01', count));
  assert.throws(() => installmentEndMonth('2199-12', 2));
});
