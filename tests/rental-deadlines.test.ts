import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contractDeadlineWindow, contractDaysRemaining } from '../src/lib/rental-deadlines';

test('Vencimentos usam trinta dias corridos atravessando ano e fevereiro bissexto', () => {
  assert.equal(contractDeadlineWindow('2026-12-20'), '2027-01-19');
  assert.equal(contractDeadlineWindow('2028-02-01'), '2028-03-02');
  assert.equal(contractDeadlineWindow('2027-02-01'), '2027-03-03');
  assert.equal(contractDeadlineWindow('2026-12-20',60), '2027-02-18');
  assert.equal(contractDeadlineWindow('2026-12-20',90), '2027-03-20');
});

test('Dias de vigência usam calendário e distinguem hoje, futuro e término passado',()=>{
 assert.equal(contractDaysRemaining('2028-02-28','2028-03-01'),2);
 assert.equal(contractDaysRemaining('2026-10-11','2026-10-11'),0);
 assert.equal(contractDaysRemaining('2026-10-11','2026-10-10'),-1);
});
