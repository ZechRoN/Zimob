import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cashSummary } from '../src/lib/rental-cash-summary';

test('Recebimentos somam centavos e descontam estornos',()=>{
 const result=cashSummary(0.30,[{amount:0.10,reverses_id:null},{amount:0.20,reverses_id:null}]);
 assert.deepEqual(result,{paid:0.30,pending:0,excess:0,status:'settled'});
 assert.deepEqual(cashSummary(100,[{amount:60,reverses_id:null},{amount:10,reverses_id:'original'}]),{paid:50,pending:50,excess:0,status:'partial'});
});
test('Distingue valor excedente de pendência e reabre após estorno',()=>{
 assert.deepEqual(cashSummary(100,[{amount:120,reverses_id:null}]),{paid:120,pending:0,excess:20,status:'excess'});
 assert.deepEqual(cashSummary(100,[{amount:100,reverses_id:null},{amount:100,reverses_id:'original'}]),{paid:0,pending:100,excess:0,status:'open'});
 assert.equal(cashSummary(0,[]).status,'settled');
 assert.deepEqual(cashSummary(-50,[]),{paid:0,pending:0,excess:0,status:'settled'});
});
test('Rejeita dinheiro inválido em vez de exibir saldo enganoso',()=>{
 assert.throws(()=>cashSummary(100,[{amount:NaN,reverses_id:null}]));
 assert.throws(()=>cashSummary(100,[{amount:1.001,reverses_id:null}]));
});
