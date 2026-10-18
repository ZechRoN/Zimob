import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pendingClosingCsv} from '../src/lib/rental-pending-export';

test('Exportação informa página e filtros, preserva centavos e neutraliza fórmulas de cadastros',()=>{
 const csv=pendingClosingCsv({month:'2026-11',page:2,count:45,code:'CT-01',status:'ended',rows:[{code:'=1+1',status:'ended',property_title:'Casa; "Azul"\nCentro',landlord_name:'\t=HYPERLINK("x")',tenant_name:'João',rent:1000.01}]});
 assert.ok(csv.startsWith('\ufeff'));
 assert.ok(csv.includes('"3";"45"'));
 assert.ok(csv.includes('"1000,01"'));
 assert.ok(csv.includes('"\'=1+1"'));
 assert.ok(csv.includes('"\'\t=HYPERLINK(""x"")"'));
 assert.ok(csv.includes('Casa; ""Azul""\nCentro'));
 assert.ok(csv.includes('"2026-11"'));
 assert.ok(csv.includes('"João"'));
 assert.ok(csv.includes('"CT-01";"Encerrados"'));
 const complete=pendingClosingCsv({month:'2026-11',page:0,count:0,code:'',status:'',rows:[],complete:true});
 assert.ok(complete.includes('todos os resultados filtrados'));
 assert.ok(complete.includes('"Todas"'));
});
