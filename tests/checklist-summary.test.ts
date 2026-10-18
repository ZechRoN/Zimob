import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarizeChecklists } from '../src/lib/checklist-summary';

test('Resumo separa ocorrências e exclui tarefas arquivadas', () => {
  const summary = summarizeChecklists(['a','b','c'], [
    { occurrence_id:'a',title:'Orçamento',done:true,archived:false },
    { occurrence_id:'a',title:'Autorização',done:false,archived:false },
    { occurrence_id:'a',title:'Tarefa antiga',done:false,archived:true },
    { occurrence_id:'b',title:'Reparo',done:true,archived:false },
    { occurrence_id:'outra',title:'Fora da página',done:false,archived:false },
  ]);
  assert.deepEqual(summary.get('a'), {total:2,done:1,pending:1,percent:50,next:['Autorização']});
  assert.deepEqual(summary.get('b'), {total:1,done:1,pending:0,percent:100,next:[]});
  assert.deepEqual(summary.get('c'), {total:0,done:0,pending:0,percent:0,next:[]});
  assert.equal(summary.has('outra'), false);
});
test('Resumo limita próximas tarefas sem esconder total pendente', () => {
  const tasks = Array.from({length:50}, (_,i)=>({occurrence_id:'a',title:`Tarefa ${i+1}`,done:false,archived:false}));
  const result = summarizeChecklists(['a'],tasks).get('a')!;
  assert.equal(result.pending,50);
  assert.deepEqual(result.next,['Tarefa 1','Tarefa 2','Tarefa 3']);
});
