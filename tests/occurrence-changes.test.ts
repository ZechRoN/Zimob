import {test} from 'node:test';
import assert from 'node:assert/strict';
import {occurrenceChanges} from '../src/lib/occurrence-changes';
import type {RentalOccurrence} from '../src/lib/rental-occurrences';
test('Histórico distingue remoção de retorno, custo zero, prestador e mudança de responsável pelo custo',()=>{
 const before={due_date:'2026-10-11',estimated_cost:null,executor:'João',cost_party:'landlord',status:'analysis',updated_at:'2026-10-11'} as RentalOccurrence;
 const after={...before,due_date:null,estimated_cost:0,executor:'Maria',cost_party:'tenant',status:'working',updated_at:'2026-10-12'} as RentalOccurrence;
 const changes=occurrenceChanges(before,after);
 assert.equal(changes.length,5);
 assert.deepEqual(changes.find(c=>c.field==='due_date'),{field:'due_date',label:'Próximo retorno',before:'11/10/2026',after:'Não informado'});
 assert.equal(changes.find(c=>c.field==='estimated_cost')?.after.replace(/\s/g,''),'R$0,00');
 assert.equal(changes.find(c=>c.field==='cost_party')?.after,'Inquilino');
 assert.equal(changes.find(c=>c.field==='status')?.after,'Em execução');
 assert.equal(changes.find(c=>c.field==='executor')?.after,'Maria');
 assert.deepEqual(occurrenceChanges(before,before),[]);
});

test('Histórico mostra aprovação, conclusão e texto sem transformar conteúdo em HTML',()=>{
 const before={title:'Torneira',description:'Problema',category:'hydraulic',priority:'normal',requester:'tenant',responsible:'Ana',approved_name:null,approved_at:null,completed_at:null} as RentalOccurrence;
 const after={...before,title:'<script>alert(1)</script>',description:'Linha 1\nLinha 2',category:'electrical',priority:'urgent',requester:'landlord',responsible:'Bia',approved_name:'Ana',approved_at:'2026-10-11T01:00:00Z',completed_at:'2026-10-11T03:00:00Z'} as RentalOccurrence;
 const changes=occurrenceChanges(before,after);
 assert.equal(changes.length,9);
 assert.equal(changes.find(c=>c.field==='title')?.after,after.title);
 assert.equal(changes.find(c=>c.field==='category')?.after,'Elétrica');
 assert.ok(changes.find(c=>c.field==='approved_at')?.after.includes('10/10/2026'));
 assert.ok(changes.find(c=>c.field==='completed_at')?.after.includes('11/10/2026'));
 assert.equal(changes.find(c=>c.field==='approved_name')?.after,'Ana');
});
