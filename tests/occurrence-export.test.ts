import {test} from 'node:test';
import assert from 'node:assert/strict';
import {occurrencePageCsv} from '../src/lib/occurrence-export';
test('Planilha de ocorrências identifica o recorte e protege conteúdo de cadastros',()=>{
 const csv=occurrencePageCsv({today:'2026-10-11',page:1,count:24,filters:{Prazo:'Período personalizado',Início:'2026-10-01',Fim:'2026-10-31'},rows:[{id:'occ-1',contract:'CT-01',title:'=1+1',category:'Manutenção; "Casa"',priority:'Alta',status:'Em execução',responsible:'\t=CMD()',dueDate:null}]});
 assert.ok(csv.startsWith('\ufeff'));
 assert.ok(csv.includes('"2026-10-11";"2";"24";"1"'));
 assert.ok(csv.includes('"Início";"2026-10-01"'));
 assert.ok(csv.includes('"\'=1+1"'));
 assert.ok(csv.includes('"\'\t=CMD()"'));
 assert.ok(csv.includes('Manutenção; ""Casa""'));
 assert.ok(csv.includes('Somente os atendimentos desta página'));
 assert.ok(csv.includes('"occ-1";"CT-01"'));
});

test('Exportação completa identifica todas as páginas',()=>{
 const csv=occurrencePageCsv({today:'2026-10-11',page:4,count:0,filters:{},rows:[],complete:true});
 assert.ok(csv.includes('todos os resultados filtrados'));
 assert.ok(csv.includes('"Todas";"0";"0"'));
 assert.ok(!csv.includes('Somente os atendimentos desta página'));
});
