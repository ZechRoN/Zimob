import {test} from 'node:test';
import assert from 'node:assert/strict';
import {collectPendingPages} from '../src/lib/rental-pending-collection';
test('Exportação completa coleta páginas, preserva ordem e rejeita alteração ou duplicação',async()=>{
 const rows=Array.from({length:23},(_,i)=>({id:String(i)}));
 const result=await collectPendingPages(async page=>({count:23,rows:rows.slice(page*20,page*20+20)}));
 assert.deepEqual(result.rows,rows);assert.equal(result.count,23);
 await assert.rejects(collectPendingPages(async page=>({count:page?22:23,rows:rows.slice(page*20,page*20+20)})),/mudou/);
 await assert.rejects(collectPendingPages(async page=>({count:23,rows:page?rows.slice(0,3):rows.slice(0,20)})),/mudou/);
 await assert.rejects(collectPendingPages(async()=>({count:23,rows:[]})),/mudou/);
 assert.deepEqual(await collectPendingPages(async()=>({count:0,rows:[]})),{count:0,rows:[]});
 await assert.rejects(collectPendingPages(async()=>({count:10001,rows:[]})),/limite/);
});

test('Exportação de ocorrências coleta páginas de quinze e rejeita tamanho inválido',async()=>{
 const rows=Array.from({length:31},(_,i)=>({id:String(i)}));
 const calls:number[]=[];
 const result=await collectPendingPages(async page=>{calls.push(page);return {count:31,rows:rows.slice(page*15,page*15+15)};},15);
 assert.deepEqual(result.rows,rows);assert.deepEqual(calls,[0,1,2]);
 await assert.rejects(collectPendingPages(async()=>({count:0,rows:[]}),0),/inválido/);
});
