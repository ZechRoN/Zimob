import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PROPERTY_PHOTO_MAX_BYTES,validatePropertyPhoto,createPostalCodeAutofill, type PostalAddress} from '../src/lib/registry-code';

test('property photos accept 15 MB inclusively and only the bucket image formats',()=>{
 assert.equal(PROPERTY_PHOTO_MAX_BYTES,15*1024*1024);
 for(const type of ['image/jpeg','image/png','image/webp','image/gif'])assert.doesNotThrow(()=>validatePropertyPhoto({size:15*1024*1024,type}));
 assert.throws(()=>validatePropertyPhoto({size:15*1024*1024+1,type:'image/png'}),/15 MB/);
 assert.throws(()=>validatePropertyPhoto({size:10,type:'image/svg+xml'}),/JPG/);
});

test('CEP lookup waits for 8 digits and preserves fields edited after request, number and complement',async()=>{
 const fields:Record<string,string>={street:'',neighborhood:'',city:'',state:'',number:'77',complement:'Apto 12'};
 let resolve!:(value:PostalAddress)=>void,called=0;
 const flow=createPostalCodeAutofill({read:name=>fields[name]||'',write:(name,value)=>{fields[name]=value;},fetchAddress:async()=>{called++;return new Promise(r=>{resolve=r;});}});
 await flow.lookup('60000');assert.equal(called,0);
 const request=flow.lookup('60000-000');assert.equal(called,1);
 fields.street='Rua digitada';flow.markEdited('street');
 fields.city='';flow.markEdited('city'); // Even edit-and-clear must be preserved.
 resolve({street:'Rua da consulta',neighborhood:'Centro',city:'Fortaleza',state:'CE'});
 await request;
 assert.deepEqual(fields,{street:'Rua digitada',neighborhood:'Centro',city:'',state:'CE',number:'77',complement:'Apto 12'});
});

test('stale CEP responses and requests after cancellation cannot overwrite the latest address',async()=>{
 const fields:Record<string,string>={};
 const pending:((v:PostalAddress)=>void)[]=[];const signals:AbortSignal[]=[];
 const flow=createPostalCodeAutofill({read:n=>fields[n]||'',write:(n,v)=>{fields[n]=v;},fetchAddress:async(_cep,signal)=>{signals.push(signal);return new Promise(r=>pending.push(r));}});
 const first=flow.lookup('60000000');const second=flow.lookup('01001000');
 assert.equal(signals[0].aborted,true);
 pending[1]({city:'São Paulo'});await second;
 pending[0]({city:'Fortaleza'});await first;assert.equal(fields.city,'São Paulo');
 const third=flow.lookup('20000000');flow.cancel();pending[2]({city:'Rio'});await third;
 assert.equal(fields.city,'São Paulo');
});
