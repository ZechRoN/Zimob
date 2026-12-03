import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rentalStatement, rentalTransferStatement } from '../src/lib/rental-statement';
import type { RentalClosing } from '../src/lib/rentals';

const closing = { id: 'registro-1', month: '2026-10-01', revision: 2, status: 'closed', closed_at: '2026-10-11T12:00:00Z', cancelled_at: null, cancellation_reason: null,
  snapshot: { contract: { code: '<script>alert(1)</script>' }, property: { title: 'Casa & Jardim' }, landlord: { name: 'Locador' }, tenant: { name: 'Locatário' },
    preview: { month: '2026-10', due_date: '2026-11-10', days: 31, month_days: 31, tenant_total: 850.25, owner_total: 790.25, agency_total: 60, lines: [{ title: 'Reparo <img src=x>', amount: 149.75, debtor: 'landlord', creditor: 'tenant', basis: 'Crédito autorizado' }] } } } as RentalClosing;

test('Demonstrativo preserva centavos, itens e revisão e escapa conteúdo de cadastros', () => {
  const result = rentalStatement(closing);
  assert.ok(result.html.includes('850,25'));
  assert.ok(result.html.includes('149,75'));
  assert.ok(result.html.includes('Revisão 2'));
  assert.ok(result.html.includes('10/11/2026'));
  assert.ok(result.html.includes('&lt;script&gt;'));
  assert.ok(result.html.includes('Casa &amp; Jardim'));
  assert.ok(!result.html.includes('<script>'));
  assert.ok(!result.html.includes('<img src=x>'));
  assert.ok(result.html.includes('não comprova pagamento'));
  assert.equal(result.filename, 'demonstrativo-2026-10-revisao-2-registro-1.html');
});
test('Demonstrativo cancelado informa situação, data e motivo sem perder valores', () => {
  const result = rentalStatement({ ...closing, status: 'cancelled', cancelled_at: '2026-10-12T12:00:00Z', cancellation_reason: '<b>Correção</b>' });
  assert.ok(result.html.includes('CANCELADO'));
  assert.ok(result.html.includes('12/10/2026'));
  assert.ok(result.html.includes('&lt;b&gt;Correção&lt;/b&gt;'));
  assert.ok(result.html.includes('850,25'));
});

test('Demonstrativo após a baixa identifica o recebimento do locatário', () => {
  const receipt = { id: 'receipt-1', amount: 1000, paid_on: '2026-11-12' };
  const statement = rentalTransferStatement(closing, receipt, false, 'receipt');
  assert.match(statement.html, /Recebimento do locatário de 12\/11\/2026/);
  assert.match(statement.html, /1\.000,00/);
  assert.doesNotMatch(statement.html, /<h2>Repasse de/);
  assert.match(
    rentalTransferStatement(closing, receipt, true, 'receipt').html,
    /Recebimento do locatário estornado/,
  );
});
