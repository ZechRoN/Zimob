import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validOccurrencePeriod} from '../src/lib/occurrence-period';
test('Período de retornos aceita limites inclusivos e rejeita datas inexistentes ou invertidas',()=>{
 assert.equal(validOccurrencePeriod('2028-02-29','2028-03-01'),true);
 assert.equal(validOccurrencePeriod('2026-10-11','2026-10-11'),true);
 for(const [start,end] of [['2026-02-29','2026-03-01'],['2026-04-31','2026-05-01'],['2026-11-01','2026-10-01'],['','2026-10-01'],['2026-1-01','2026-10-01'],['1899-12-31','2026-10-01']]) assert.equal(validOccurrencePeriod(start,end),false);
});
