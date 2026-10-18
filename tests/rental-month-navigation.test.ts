import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adjacentRentalMonth } from '../src/lib/rental-month-navigation';

test('Navegação de competência atravessa anos e preserva fevereiro sem conversão de fuso',()=>{
 assert.equal(adjacentRentalMonth('2026-12',1),'2027-01');
 assert.equal(adjacentRentalMonth('2027-01',-1),'2026-12');
 assert.equal(adjacentRentalMonth('2028-02',1),'2028-03');
 assert.equal(adjacentRentalMonth('1900-01',-1),null);
 assert.equal(adjacentRentalMonth('2199-12',1),null);
 for(const value of ['', '2026-13', '2026-1', '1899-12','2200-01']) assert.equal(adjacentRentalMonth(value,1),null);
});
