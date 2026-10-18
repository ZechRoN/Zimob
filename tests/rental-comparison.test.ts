import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareRentalPreviews } from '../src/lib/rental-comparison';
import type { RentalPreview } from '../src/lib/rentals';

const preview: RentalPreview = { month:'2026-10', days:31, month_days:31, due_date:'2026-11-10', rent:1000, admin_fee:60, tenant_total:1000, owner_total:940, agency_total:60, lines:[{title:'Aluguel',amount:1000,debtor:'tenant',creditor:'landlord',basis:'31/31 dias'}] };
test('Comparação conserva centavos e sinal de créditos sem modificar os valores originais', () => {
 const current = {...preview, tenant_total:999.99, owner_total:939.99};
 const result=compareRentalPreviews(preview,current);
 assert.equal(result.totals[0].difference,-0.01);
 assert.equal(result.totals[1].difference,-0.01);
 assert.equal(result.totals[2].difference,0);
 assert.equal(preview.tenant_total,1000);
 assert.equal(compareRentalPreviews({...preview,tenant_total:-10.01},{...preview,tenant_total:-5}).totals[0].difference,5.01);
});
test('Totais iguais não escondem mudança de itens ou vencimento; ordem dos itens é irrelevante', () => {
 assert.equal(compareRentalPreviews(preview,{...preview,lines:[{...preview.lines[0],basis:'Base alterada'}]}).itemsChanged,true);
 assert.equal(compareRentalPreviews(preview,{...preview,due_date:'2026-11-11'}).datesChanged,true);
 const lines=[...preview.lines,{...preview.lines[0],title:'Outro item',amount:10}];
 assert.equal(compareRentalPreviews({...preview,lines},{...preview,lines:[...lines].reverse()}).itemsChanged,false);
});
test('Comparação recusa competências distintas e valores que não podem ser conferidos', () => {
 assert.throws(()=>compareRentalPreviews(preview,{...preview,month:'2026-11'}));
 assert.throws(()=>compareRentalPreviews(preview,{...preview,tenant_total:NaN}));
});
