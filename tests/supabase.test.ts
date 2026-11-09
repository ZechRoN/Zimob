import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { installmentEndMonth } from '../src/lib/rental-installments'

const ids = {
 master: '00000000-0000-0000-0000-000000000001',
 owner: '00000000-0000-0000-0000-000000000002',
 broker: '00000000-0000-0000-0000-000000000003',
 other: '00000000-0000-0000-0000-000000000004',
 a: '10000000-0000-0000-0000-000000000001',
 b: '10000000-0000-0000-0000-000000000002',
 pa: '20000000-0000-0000-0000-000000000001',
 pb: '20000000-0000-0000-0000-000000000002',
}
async function fixture() {
 const db = new PGlite()
 await db.exec(`
 CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
 CREATE SCHEMA auth; CREATE SCHEMA storage;
 CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,email_confirmed_at timestamptz);
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
 GRANT USAGE ON SCHEMA public,auth TO anon,authenticated;
 CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 CREATE TABLE storage.objects(id uuid DEFAULT gen_random_uuid(),bucket_id text,name text,owner_id text,metadata jsonb);
 ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
 GRANT USAGE ON SCHEMA storage TO anon,authenticated;
 GRANT SELECT,INSERT,UPDATE,DELETE ON storage.objects TO authenticated;
 CREATE FUNCTION storage.foldername(text) RETURNS text[] LANGUAGE sql AS $$ SELECT (string_to_array($1,'/'))[1:array_length(string_to_array($1,'/'),1)-1] $$;
 `)
 const paths = existsSync('supabase/migrations')
  ? readdirSync('supabase/migrations').filter(n=>n.endsWith('.sql')).sort().map(n=>'supabase/migrations/'+n)
  : ['scripts/native/supabase-database.sql']
 for(const path of paths) {
  if(path.endsWith('202610090004_people_properties.sql')) await db.exec('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon,authenticated;')
  try { await db.exec(readFileSync(path,'utf8').replace(/create extension if not exists pgcrypto;/ig,'')) }
  catch (e:any) { throw new Error(`${path}: ${e.message} (posição ${e.position ?? e.internalPosition ?? '?'})`,{cause:e}) }
 }
 await db.exec(`
 INSERT INTO auth.users VALUES('${ids.master}','contato@zivello.com.br',now()),('${ids.owner}','owner@example.com',now()),('${ids.broker}','broker@example.com',now()),('${ids.other}','other@example.com',now());
 SELECT set_config('request.jwt.claim.sub','${ids.master}',false);
 SELECT set_config('request.jwt.claims','{"email":"contato@zivello.com.br"}',false);
 INSERT INTO company(id,name,slug,owner_email,status) VALUES('${ids.a}','A','agency-a','owner@example.com','active'),('${ids.b}','B','agency-b','other@example.com','active');
 INSERT INTO company_user(company_id,email,user_id,role) VALUES('${ids.a}','owner@example.com','${ids.owner}','owner'),('${ids.a}','broker@example.com','${ids.broker}','corretor'),('${ids.b}','other@example.com','${ids.other}','owner');
 INSERT INTO property(id,company_id,title,price,owner_email) VALUES('${ids.pa}','${ids.a}','Casa A',100,'private@example.com'),('${ids.pb}','${ids.b}','Casa B',200,'private-b@example.com');
 INSERT INTO revenue(company_id,amount,description,date) VALUES('${ids.a}',100,'Receita',current_date);
 `)
 return db
}
async function login(db:PGlite,id:string,role='authenticated') {
 await db.exec('RESET ROLE')
 await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[id])
 await db.query("SELECT set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:id,email:id===ids.master?'contato@zivello.com.br':id===ids.owner?'owner@example.com':'broker@example.com'})])
 await db.exec('SET ROLE '+role)
}
async function rpc(db:PGlite,name:string,args:object) {
 return (await db.query<{result:any}>(`SELECT public.${name}($1::jsonb) AS result`,[JSON.stringify(args)])).rows[0].result
}

test('Plano da imobiliária: Master troca planos sem alterar validade e usuários comuns não podem trocar',async()=>{
 const db=await fixture();try{
 await login(db,ids.master)
 await db.query("UPDATE company SET plano='starter',trial_ate='2026-11-20',subscription_ends_on='2027-02-28' WHERE id=$1",[ids.a])
 for(const [previous,next] of [['starter','pro'],['pro','enterprise'],['enterprise','starter']]){
  const changed=await db.query<{plano:string}>("UPDATE company SET plano=$1 WHERE id=$2 AND plano=$3 RETURNING plano",[next,ids.a,previous])
  assert.equal(changed.rows[0].plano,next)
 }
 assert.equal((await db.query("UPDATE company SET plano='enterprise' WHERE id=$1 AND plano='pro' RETURNING id",[ids.a])).rows.length,0,'Um painel desatualizado não sobrescreve o plano atual')
 await login(db,ids.owner)
 await assert.rejects(db.query("UPDATE company SET plano='enterprise' WHERE id=$1",[ids.a]),/administrativos|permission/)
 await login(db,ids.broker)
 assert.equal((await db.query("UPDATE company SET plano='enterprise' WHERE id=$1 RETURNING id",[ids.a])).rows.length,0)
 await login(db,ids.other)
 assert.equal((await db.query("UPDATE company SET plano='enterprise' WHERE id=$1 RETURNING id",[ids.a])).rows.length,0)
 await login(db,ids.master)
 const saved=(await db.query<{plano:string;status:string;trial:string;paid:string}>("SELECT plano,status,trial_ate::text trial,subscription_ends_on::text paid FROM company WHERE id=$1",[ids.a])).rows[0]
 assert.deepEqual(saved,{plano:'starter',status:'active',trial:'2026-11-20',paid:'2027-02-28'})
 await assert.rejects(db.query("UPDATE company SET plano='desconhecido' WHERE id=$1",[ids.a]))
 }finally{await db.close()}
})

test('Revisões contratuais preservam competências, fechamentos e histórico sem duplicar pedidos',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner)
 const landlord=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Locador revisão',ARRAY['locador']) RETURNING id",[ids.a])).rows[0].id
 const tenant=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Locatário revisão',ARRAY['locatario']) RETURNING id",[ids.a])).rows[0].id
 const contract=(await db.query<{id:string}>("INSERT INTO rental_contract(company_id,code,property_id,landlord_id,tenant_id,start_date,end_date,rent,admin_rate,proration,due_day,due_month_offset) VALUES($1,'CT-REV',$2,$3,$4,'2026-01-01','2026-12-31',1000,6,'actual_days',10,1) RETURNING id",[ids.a,ids.pa,landlord,tenant])).rows[0].id
 await db.query("UPDATE rental_contract SET status='active' WHERE id=$1",[contract])
 const preview=(month:string)=>rpc(db,'zimob_rental_preview',{contract_id:contract,month})
 const request={contract_id:contract,request_id:'30000000-0000-0000-0000-000000000001',expected_revision:0,kind:'adjustment',effective_month:'2026-07',rent:1100,admin_rate:6,due_day:10,due_month_offset:1,reason:'Reajuste acordado de dez por cento'}
 const revision=await rpc(db,'zimob_amend_rental',request)
 assert.equal(revision.revision,1)
 assert.equal((await rpc(db,'zimob_amend_rental',request)).id,revision.id)
 await assert.rejects(rpc(db,'zimob_amend_rental',{...request,rent:1200}),/reutilizado/)
 assert.equal((await preview('2026-06')).rent,1000)
 assert.equal((await preview('2026-07')).rent,1100)
 assert.equal((await preview('2026-07')).admin_fee,66)
 const review=await rpc(db,'zimob_rental_review',{contract_id:contract,month:'2026-07'})
 assert.equal(review.contract.rent,1100)
 await rpc(db,'zimob_close_rental',{contract_id:contract,month:'2026-07',expected:review})
 const next={...request,request_id:crypto.randomUUID(),expected_revision:1,rent:1200}
 await assert.rejects(rpc(db,'zimob_amend_rental',next),/fechamento aprovado/)
 await assert.rejects(rpc(db,'zimob_amend_rental',{...next,effective_month:'2026-08',expected_revision:0}),/mudaram/)
 await rpc(db,'zimob_amend_rental',{...next,effective_month:'2026-08',kind:'amendment',admin_rate:8,due_day:20})
 assert.equal((await preview('2026-08')).admin_fee,96)
 assert.equal((await preview('2026-08')).due_date,'2026-09-20')
 const pending=await rpc(db,'zimob_pending_rental_closings',{company_id:ids.a,month:'2026-08'})
 assert.equal(pending.rows[0].rent,1200)
 await assert.rejects(db.query('UPDATE rental_contract_revision SET reason=$1 WHERE id=$2',['Alterar história',revision.id]),/permission/)
 await login(db,ids.other)
 assert.equal((await db.query('SELECT * FROM rental_contract_revision')).rows.length,0)
 await assert.rejects(rpc(db,'zimob_amend_rental',{...next,expected_revision:2,effective_month:'2026-09'}),/permissão/)
 await login(db,ids.broker)
 await assert.rejects(rpc(db,'zimob_amend_rental',{...next,expected_revision:2,effective_month:'2026-09'}),/permissão/)
 await login(db,ids.owner)
 const renewal=await rpc(db,'zimob_amend_rental',{...next,request_id:crypto.randomUUID(),expected_revision:2,kind:'renewal',effective_month:'2027-01',new_end_date:'2027-12-31'})
 assert.equal(renewal.revision,3)
 assert.equal((await preview('2027-01')).rent,1200)
 assert.equal((await preview('2026-07')).rent,1100)
 await assert.rejects(db.query("UPDATE rental_contract SET end_date='2028-12-31' WHERE id=$1",[contract]),/imutáveis/)
 const future=(await db.query<{id:string}>("INSERT INTO rental_contract(company_id,code,property_id,landlord_id,tenant_id,start_date,end_date,rent,admin_rate,proration,due_day,due_month_offset) VALUES($1,'CT-FUT',$2,$3,$4,'2028-01-01','2028-12-31',1000,6,'full_month',10,1) RETURNING id",[ids.a,ids.pa,landlord,tenant])).rows[0].id
 await db.query("UPDATE rental_contract SET status='active' WHERE id=$1",[future])
 await assert.rejects(rpc(db,'zimob_amend_rental',{...next,request_id:crypto.randomUUID(),expected_revision:3,kind:'renewal',effective_month:'2028-01',new_end_date:'2028-12-31'}),/sobreposto/)
 assert.equal((await db.query<{n:number}>('SELECT count(*)::int n FROM rental_contract_revision WHERE contract_id=$1',[contract])).rows[0].n,3)
 assert.equal((await db.query<{end_date:string}>('SELECT end_date::text FROM rental_contract WHERE id=$1',[contract])).rows[0].end_date,'2027-12-31')
 await assert.rejects(rpc(db,'zimob_amend_rental',{...next,request_id:crypto.randomUUID(),expected_revision:3,effective_month:'2026-01'}),/anteceder/)
 await assert.rejects(rpc(db,'zimob_amend_rental',{...next,request_id:crypto.randomUUID(),expected_revision:3,effective_month:'2027-02',kind:'adjustment',admin_rate:9}),/apenas o aluguel/)
 const correction=await rpc(db,'zimob_amend_rental',{...next,request_id:crypto.randomUUID(),expected_revision:3,kind:'amendment',effective_month:'2027-01',rent:1250,admin_rate:8,due_day:20})
 assert.equal(correction.previous_terms.rent,1200)
 assert.equal((await preview('2027-01')).rent,1250)
 assert.equal((await preview('2026-08')).rent,1200)
 }finally{await db.close()}
})

test('Renovação no meio do mês preserva fechamento até cancelamento explícito',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner)
 const landlord=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Locador parcial',ARRAY['locador']) RETURNING id",[ids.a])).rows[0].id
 const tenant=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Locatário parcial',ARRAY['locatario']) RETURNING id",[ids.a])).rows[0].id
 const id=(await db.query<{id:string}>("INSERT INTO rental_contract(company_id,code,property_id,landlord_id,tenant_id,start_date,end_date,rent,admin_rate,proration,due_day,due_month_offset) VALUES($1,'CT-PARCIAL',$2,$3,$4,'2026-01-01','2026-11-15',3000,6,'actual_days',10,1) RETURNING id",[ids.a,ids.pa,landlord,tenant])).rows[0].id
 await db.query("UPDATE rental_contract SET status='active' WHERE id=$1",[id])
 const expected=await rpc(db,'zimob_rental_review',{contract_id:id,month:'2026-11'})
 assert.equal(expected.preview.rent,1500)
 const closing=await rpc(db,'zimob_close_rental',{contract_id:id,month:'2026-11',expected})
 const request={contract_id:id,request_id:crypto.randomUUID(),expected_revision:0,kind:'renewal',effective_month:'2026-12',new_end_date:'2027-12-31',rent:3000,admin_rate:6,due_day:10,due_month_offset:1,reason:'Prorrogação conferida das partes'}
 await assert.rejects(rpc(db,'zimob_amend_rental',request),/fechamento aprovado/)
 await rpc(db,'zimob_cancel_rental_closing',{id:closing.id,reason:'Revisar prorrogação do período parcial'})
 await rpc(db,'zimob_amend_rental',request)
 assert.equal((await rpc(db,'zimob_rental_preview',{contract_id:id,month:'2026-11'})).rent,3000)
 assert.equal((await db.query<{snapshot:any}>('SELECT snapshot FROM rental_closing WHERE id=$1',[closing.id])).rows[0].snapshot.preview.rent,1500)
 }finally{await db.close()}
})

test('Importação assistida valida sem gravar, confirma atomicamente e reconhece repetição',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner)
 const rows=[{legacy_id:'L1',data:{kind:'pf',name:'Locador importado',document:'12345678901',roles:['locador','proprietario']}},{legacy_id:'T1',data:{kind:'pf',name:'Locatário importado',document:'23456789012',roles:['locatario']}}]
 const preview=await rpc(db,'zimob_registry_import',{action:'preview',company_id:ids.a,entity:'people',source:'piloto',request_id:crypto.randomUUID(),rows})
 assert.equal(preview.report.ready,true)
 assert.equal((await db.query('SELECT * FROM person')).rows.length,0)
 const commit=await rpc(db,'zimob_registry_import',{action:'commit',batch_id:preview.id})
 assert.equal(commit.status,'committed')
 assert.equal((await db.query('SELECT * FROM person')).rows.length,2)
 assert.deepEqual(await rpc(db,'zimob_registry_import',{action:'commit',batch_id:preview.id}),commit)
 const repeat=await rpc(db,'zimob_registry_import',{action:'preview',company_id:ids.a,entity:'people',source:'piloto',request_id:crypto.randomUUID(),rows})
 assert.equal(repeat.report.skipped,2)
 const bad=await rpc(db,'zimob_registry_import',{action:'preview',company_id:ids.a,entity:'people',source:'piloto',request_id:crypto.randomUUID(),rows:[{legacy_id:'NEW',data:{kind:'pf',name:'Pessoa válida',roles:['fiador']}},{legacy_id:'BAD',data:{kind:'pf',name:'X',roles:['fiador']}}]})
 assert.equal(bad.report.ready,false)
 assert.equal((await rpc(db,'zimob_registry_import',{action:'commit',batch_id:bad.id})).status,'preview')
 assert.equal((await db.query('SELECT * FROM person')).rows.length,2)
 const property=await rpc(db,'zimob_registry_import',{action:'preview',company_id:ids.a,entity:'properties',source:'piloto',request_id:crypto.randomUUID(),rows:[{legacy_id:'P1',data:{code:'IMP-001',owner_document:'12345678901',property:{title:'Casa importada',price:1000,type:'casa',transaction:'aluguel',status:'disponivel',address:{street:'Rua de teste',number:'10'}}}}]})
 assert.equal(property.report.ready,true)
 await rpc(db,'zimob_registry_import',{action:'commit',batch_id:property.id})
 const importedProperty=(await db.query<{id:string;status:string;address:any}>("SELECT id,status,address FROM property WHERE company_id=$1 AND code='IMP-001'",[ids.a])).rows[0]
 assert.equal(importedProperty.status,'inativo')
 assert.equal(importedProperty.address.number,'10')
 const contracts=await rpc(db,'zimob_registry_import',{action:'preview',company_id:ids.a,entity:'contracts',source:'piloto',request_id:crypto.randomUUID(),rows:[{legacy_id:'C1',data:{code:'CT-IMP',property_code:'IMP-001',landlord_document:'12345678901',tenant_document:'23456789012',start_date:'2026-01-01',end_date:'2027-12-31',rent:1000,admin_rate:6,proration:'full_month',due_day:10,due_month_offset:1,status:'active'}}]})
 assert.equal(contracts.report.ready,true)
 await rpc(db,'zimob_registry_import',{action:'commit',batch_id:contracts.id})
 assert.equal((await db.query<{status:string}>("SELECT status FROM rental_contract WHERE code='CT-IMP'")).rows[0].status,'draft')
 const raceRows=[{legacy_id:'R1',data:{kind:'pf',name:'Registro não persistido',roles:['fiador']}},{legacy_id:'R2',data:{kind:'pf',name:'Documento concorrente',document:'34567890123',roles:['fiador']}}]
 const race=await rpc(db,'zimob_registry_import',{action:'preview',company_id:ids.a,entity:'people',source:'piloto',request_id:crypto.randomUUID(),rows:raceRows})
 await db.query("INSERT INTO person(company_id,kind,name,document,roles) VALUES($1,'pf','Cadastro feito depois da prévia','34567890123',ARRAY['fiador'])",[ids.a])
 assert.equal((await rpc(db,'zimob_registry_import',{action:'commit',batch_id:race.id})).report.ready,false)
 assert.equal((await db.query("SELECT * FROM person WHERE name='Registro não persistido'")).rows.length,0)
 const changed=await rpc(db,'zimob_registry_import',{action:'preview',company_id:ids.a,entity:'people',source:'piloto',request_id:crypto.randomUUID(),rows:[{...rows[0],data:{...rows[0].data,name:'Nome diferente'}}]})
 assert.equal(changed.report.ready,false)
 const duplicateId=crypto.randomUUID()
 await rpc(db,'zimob_registry_import',{action:'preview',company_id:ids.a,entity:'people',source:'piloto',request_id:duplicateId,rows})
 await assert.rejects(rpc(db,'zimob_registry_import',{action:'preview',company_id:ids.a,entity:'people',source:'piloto',request_id:duplicateId,rows:raceRows}),/reutilizado/)
 await assert.rejects(rpc(db,'zimob_registry_import',{action:'preview',company_id:ids.a,entity:'people',source:'piloto',request_id:crypto.randomUUID(),rows:Array(101).fill(rows[0])}),/100 registros/)
 await login(db,ids.other)
 await assert.rejects(rpc(db,'zimob_registry_import',{action:'commit',batch_id:preview.id}),/permissão/)
 assert.equal((await db.query('SELECT * FROM registry_import_batch')).rows.length,0)
 await login(db,ids.broker)
 await assert.rejects(rpc(db,'zimob_registry_import',{action:'preview',company_id:ids.a,entity:'people',source:'piloto',request_id:crypto.randomUUID(),rows}),/permissão/)
 }finally{await db.close()}
})

test('Portal do locatário: liberação explícita, conversa privada e extratos isolados por participante',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner)
 const landlord=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,email,roles) VALUES($1,'pf','Locador portal','broker@example.com',ARRAY['locador']) RETURNING id",[ids.a])).rows[0].id
 const tenant=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,email,roles) VALUES($1,'pf','Locatário portal','other@example.com',ARRAY['locatario']) RETURNING id",[ids.a])).rows[0].id
 const contract=(await db.query<{id:string}>("INSERT INTO rental_contract(company_id,code,property_id,landlord_id,tenant_id,start_date,end_date,rent,admin_rate,proration,due_day,due_month_offset) VALUES($1,'CT-LOCATARIO',$2,$3,$4,'2026-01-01','2026-12-31',1000,6,'full_month',10,1) RETURNING id",[ids.a,ids.pa,landlord,tenant])).rows[0].id
 await db.query("UPDATE rental_contract SET status='active' WHERE id=$1",[contract])
 const internal=await rpc(db,'zimob_save_occurrence',{contract_id:contract,title:'Assunto privado com proprietário',description:'PRIVADO',category:'other',priority:'normal',responsible:'Equipe',requester:'landlord'})
 const expected=await rpc(db,'zimob_rental_review',{contract_id:contract,month:'2026-01'})
 const closing=await rpc(db,'zimob_close_rental',{contract_id:contract,month:'2026-01',expected})
 // Legacy snapshots can contain private credit metadata. Seed that shape as the fixture owner.
 await db.exec('RESET ROLE; ALTER TABLE rental_closing DISABLE TRIGGER guard_rental_closing')
 await db.query("UPDATE rental_closing SET snapshot=jsonb_set(snapshot,'{preview,lines}',(snapshot->'preview'->'lines')||$1::jsonb) WHERE id=$2",[JSON.stringify([{title:'Crédito de reparo',amount:0,debtor:'landlord',creditor:'tenant',basis:'JUSTIFICATIVA INTERNA',document_id:'documento-privado',occurrence_id:internal.id,credit_id:'credito-interno'}]),closing.id])
 await db.exec('ALTER TABLE rental_closing ENABLE TRIGGER guard_rental_closing')
 await login(db,ids.owner)
 await db.query("INSERT INTO rental_cash_entry(company_id,closing_id,kind,amount,paid_on,reference) VALUES($1,$2,'receipt',100,'2026-01-10','Recebimento manual'),($1,$2,'transfer',50,'2026-01-10','Repasse privado')",[ids.a,closing.id])
 await login(db,ids.other)
 assert.equal((await rpc(db,'zimob_tenant_portal',{kind:'contracts'})).count,0)
 await login(db,ids.owner)
 await rpc(db,'zimob_tenant_portal_access',{action:'grant',person_id:tenant,email:'other@example.com'})
 await login(db,ids.other)
 assert.equal((await rpc(db,'zimob_portal_statements',{mode:'tenant'})).count,0)
 await login(db,ids.owner)
 await rpc(db,'zimob_tenant_portal_access',{action:'grant',person_id:tenant,email:'other@example.com',statements_enabled:true})
 await rpc(db,'zimob_owner_portal_access',{action:'grant',person_id:landlord,email:'broker@example.com',statements_enabled:true})
 await login(db,ids.other)
 const contracts=await rpc(db,'zimob_tenant_portal',{kind:'contracts'})
 assert.equal(contracts.count,1);assert.equal(JSON.stringify(contracts).includes(landlord),false)
 assert.equal((await rpc(db,'zimob_tenant_portal',{kind:'occurrences'})).count,0)
 await assert.rejects(rpc(db,'zimob_tenant_conversation',{id:internal.id}),/permissão/)
 const req={id:crypto.randomUUID(),contract_id:contract,title:'Torneira do locatário',description:'Vazamento na cozinha',category:'hydraulic',priority:'normal'}
 const occurrence=await rpc(db,'zimob_tenant_request',req)
 assert.equal((await rpc(db,'zimob_tenant_request',req)).id,occurrence.id)
 const file=await rpc(db,'zimob_tenant_attachment',{action:'prepare',occurrence_id:occurrence.id,id:crypto.randomUUID(),title:'Foto da torneira',file_name:'foto.png',mime_type:'image/png',file_size:4})
 await db.query("INSERT INTO storage.objects(bucket_id,name,metadata) VALUES('rental-tenant-files',$1,'{\"size\":4,\"mimetype\":\"image/png\"}')",[file.object_path])
 await rpc(db,'zimob_tenant_attachment',{action:'confirm',occurrence_id:occurrence.id,id:file.id})
 assert.equal((await rpc(db,'zimob_tenant_attachment',{occurrence_id:occurrence.id})).count,1)
 const statements=await rpc(db,'zimob_portal_statements',{mode:'tenant'})
 assert.equal(statements.count,1);assert.equal(statements.rows[0].expected,1000);assert.equal(statements.rows[0].received,100)
 assert.equal(Object.hasOwn(statements.rows[0],'transferred'),false)
 assert.equal(JSON.stringify(statements).includes('Repasse privado'),false)
 assert.equal(JSON.stringify(statements).includes('JUSTIFICATIVA INTERNA'),false)
 assert.equal(JSON.stringify(statements).includes('documento-privado'),false)
 for(const line of statements.rows[0].lines)assert.deepEqual(Object.keys(line).sort(),['title','amount','debtor','creditor'].sort())
 assert.equal((await rpc(db,'zimob_portal_statements',{mode:'landlord'})).count,0)
 await login(db,ids.owner)
 await rpc(db,'zimob_tenant_conversation',{id:occurrence.id,action:'send',message_id:crypto.randomUUID(),body:'Equipe agendará o atendimento'})
 await login(db,ids.broker)
 const owner=await rpc(db,'zimob_portal_statements',{mode:'landlord'})
 assert.equal(owner.rows[0].expected,940);assert.equal(owner.rows[0].transferred,50)
 assert.equal((await db.query("SELECT * FROM storage.objects WHERE bucket_id='rental-tenant-files'")).rows.length,0)
 await assert.rejects(rpc(db,'zimob_tenant_attachment',{occurrence_id:occurrence.id}),/permissão/)
 await login(db,ids.other)
 assert.equal((await rpc(db,'zimob_tenant_conversation',{id:occurrence.id})).count,2)
 await assert.rejects(rpc(db,'zimob_portal_conversation',{id:occurrence.id}),/permissão/)
 await login(db,ids.owner)
 await rpc(db,'zimob_tenant_portal_access',{action:'revoke',person_id:tenant})
 await login(db,ids.other)
 assert.equal((await rpc(db,'zimob_tenant_portal',{kind:'contracts'})).has_access,false)
 assert.equal((await rpc(db,'zimob_portal_statements',{mode:'tenant'})).count,0)
 await assert.rejects(rpc(db,'zimob_tenant_conversation',{id:occurrence.id}),/permissão/)
 }finally{await db.close()}
})

test('Validade de assinatura: somente o master altera e o bootstrap retorna a data',async()=>{
 const db=await fixture();try{
 await login(db,ids.master)
 await db.query("UPDATE company SET subscription_ends_on='2026-11-07' WHERE id=$1",[ids.a])
 await login(db,ids.owner)
 const bootstrap=await rpc(db,'zimob_bootstrap',{})
 assert.equal(bootstrap.company.subscription_ends_on,'2026-11-07')
 await assert.rejects(db.query("UPDATE company SET subscription_ends_on='2030-01-01' WHERE id=$1",[ids.a]),/administrativos/)
 await login(db,ids.other)
 assert.equal((await db.query('SELECT subscription_ends_on FROM company WHERE id=$1',[ids.a])).rows.length,0)
 }finally{await db.close()}
})

test('Tutoriais: progresso próprio persiste e não pode ser lido ou alterado por outra conta',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner);
 await db.query("INSERT INTO user_tutorial_progress(tutorial_id,status,step) VALUES('/app/ai-growth','in_progress',2)");
 await db.query("UPDATE user_tutorial_progress SET status='completed',step=7 WHERE tutorial_id='/app/ai-growth'");
 await login(db,ids.other);
 assert.equal((await db.query('SELECT * FROM user_tutorial_progress')).rows.length,0);
 await assert.rejects(db.query("INSERT INTO user_tutorial_progress(user_id,tutorial_id,status) VALUES($1,'welcome:v1','ignored')",[ids.owner]),/policy/);
 await login(db,ids.owner);
 const saved=(await db.query<{status:string;step:number}>('SELECT * FROM user_tutorial_progress')).rows[0];
 assert.equal(saved.status,'completed');assert.equal(saved.step,7);
 await assert.rejects(db.query("UPDATE user_tutorial_progress SET user_id=$1",[ids.other]),/policy/);
 await login(db,ids.owner,'anon');
 await assert.rejects(db.query('SELECT * FROM user_tutorial_progress'),/permission/);
 }finally{await db.close()}
});

test('Novos cadastros removem privilégios destrutivos herdados do Supabase',async()=>{
 const db=await fixture();try{
 for(const table of ['person','property_internal','registry_audit','person_bank_account','rental_document','rental_contract','rental_charge','rental_charge_exception','rental_closing','rental_guarantee']) {
  const result=await db.query<{allowed:boolean}>("SELECT has_table_privilege('authenticated',$1,'TRUNCATE') OR has_table_privilege('anon',$1,'SELECT') AS allowed",['public.'+table])
  assert.equal(result.rows[0].allowed,false,table)
 }
 }finally{await db.close()}
})

test('Ocorrências: aprovação, histórico, reabertura, conflito e isolamento',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner)
 const landlord=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Locador manutenção',ARRAY['locador']) RETURNING id",[ids.a])).rows[0].id
 const tenant=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Locatário manutenção',ARRAY['locatario']) RETURNING id",[ids.a])).rows[0].id
 const contract=(await db.query<{id:string}>("INSERT INTO rental_contract(company_id,code,property_id,landlord_id,tenant_id,start_date,end_date,rent,admin_rate,proration,due_day,due_month_offset) VALUES($1,'CT-MAN',$2,$3,$4,'2026-01-01','2026-12-31',1000,6,'actual_days',10,1) RETURNING id",[ids.a,ids.pa,landlord,tenant])).rows[0].id
 const create={contract_id:contract,title:'Torneira vazando',description:'Vazamento na cozinha',category:'hydraulic',priority:'high',responsible:'Atendimento',due_date:'2026-10-12',requester:'tenant'}
 await assert.rejects(rpc(db,'zimob_save_occurrence',create),/rascunho/)
 await db.query("UPDATE rental_contract SET status='active' WHERE id=$1",[contract])
 let occ=await rpc(db,'zimob_save_occurrence',create)
 assert.equal(occ.status,'open');assert.equal(occ.created_by,ids.owner)
 assert.deepEqual(await rpc(db,'zimob_occurrence_metrics',{company_id:ids.a,today:'2026-10-11'}),[1,0,0,0,0,1,0,0,0,0]);
 await assert.rejects(rpc(db,'zimob_occurrence_metrics',{company_id:ids.b,today:'2026-10-11'}),/permissão/);
 await assert.rejects(rpc(db,'zimob_occurrence_metrics',{company_id:ids.a,today:'2026-02-30'}));
 await assert.rejects(rpc(db,'zimob_save_occurrence',{id:occ.id,expected:occ.updated_at,status:'approved',note:'Orçamento autorizado'}),/orçamento/)
 const oldStamp=occ.updated_at
 occ=await rpc(db,'zimob_save_occurrence',{id:occ.id,expected:occ.updated_at,status:'approved',estimated_cost:150,cost_party:'landlord',note:'Proprietário autorizou orçamento',audience:'landlord'})
 assert.equal(occ.approved_by,ids.owner);assert.equal(Number(occ.estimated_cost),150)
 occ=await rpc(db,'zimob_save_occurrence',{id:occ.id,expected:occ.updated_at,status:'approved',estimated_cost:180,note:'Correção do orçamento aprovado'})
 assert.equal(occ.status,'waiting_quote');assert.equal(occ.approved_by,null)
 assert.equal((await rpc(db,'zimob_occurrence_metrics',{company_id:ids.a,today:'2026-10-11'}))[7],1);
 occ=await rpc(db,'zimob_save_occurrence',{id:occ.id,expected:occ.updated_at,status:'approved',note:'Nova aprovação explícita do orçamento corrigido'})
 assert.equal(occ.approved_by,ids.owner)
 await assert.rejects(rpc(db,'zimob_save_occurrence',{id:occ.id,expected:oldStamp,responsible:'Outro'}),/atualizada/)
 await assert.rejects(rpc(db,'zimob_save_occurrence',{id:occ.id,expected:occ.updated_at,status:'completed'}),/comentário/)
 occ=await rpc(db,'zimob_save_occurrence',{id:occ.id,expected:occ.updated_at,status:'completed',note:'Reparo concluído e conferido'})
 assert.ok(occ.completed_at)
 assert.deepEqual(await rpc(db,'zimob_occurrence_metrics',{company_id:ids.a,today:'2026-10-11'}),Array(10).fill(0));
 await assert.rejects(rpc(db,'zimob_save_occurrence',{id:occ.id,expected:occ.updated_at,status:'open'}),/comentário/)
 occ=await rpc(db,'zimob_save_occurrence',{id:occ.id,expected:occ.updated_at,status:'open',note:'Vazamento voltou; reabrir atendimento'})
 assert.equal(occ.completed_at,null)
 occ=await rpc(db,'zimob_save_occurrence',{id:occ.id,expected:occ.updated_at,estimated_cost:200,note:'Novo orçamento solicitado'})
 assert.equal(occ.approved_by,null)
 const before=(await db.query('SELECT * FROM rental_occurrence_event')).rows.length
 await rpc(db,'zimob_add_occurrence_message',{id:occ.id,body:'Prestador retorna amanhã',audience:'internal'})
 assert.equal((await db.query('SELECT * FROM rental_occurrence_event')).rows.length,before+1)
 await assert.rejects(db.query('DELETE FROM rental_occurrence_event'),/permission/)
 await assert.rejects(db.query("UPDATE rental_occurrence SET responsible='Sem histórico'"),/permission/)
 await login(db,ids.other)
 assert.equal((await db.query('SELECT * FROM rental_occurrence')).rows.length,0)
 assert.equal((await db.query('SELECT * FROM rental_occurrence_event')).rows.length,0)
 await assert.rejects(rpc(db,'zimob_add_occurrence_message',{id:occ.id,body:'Invasão'}),/permissão/)
 await login(db,ids.broker)
 assert.equal((await db.query('SELECT * FROM rental_occurrence')).rows.length,0)
 await assert.rejects(rpc(db,'zimob_save_occurrence',create),/permissão/)
 }finally{await db.close()}
})

test('Checklist: tarefas, autoria, repetição, conflito e isolamento',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner)
 const landlord=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Locador checklist',ARRAY['locador']) RETURNING id",[ids.a])).rows[0].id
 const tenant=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Inquilino checklist',ARRAY['locatario']) RETURNING id",[ids.a])).rows[0].id
 const contract=(await db.query<{id:string}>("INSERT INTO rental_contract(company_id,code,property_id,landlord_id,tenant_id,start_date,end_date,rent,admin_rate,proration,due_day,due_month_offset) VALUES($1,'CT-CHECK',$2,$3,$4,'2026-01-01','2026-12-31',1000,6,'actual_days',10,1) RETURNING id",[ids.a,ids.pa,landlord,tenant])).rows[0].id
 await db.query("UPDATE rental_contract SET status='active' WHERE id=$1",[contract])
 const occ=await rpc(db,'zimob_save_occurrence',{contract_id:contract,title:'Checklist reparo',description:'Conferir rotina da manutenção',category:'hydraulic',priority:'normal',requester:'tenant',responsible:'Atendimento'})
 const input={action:'add',occurrence_id:occ.id,id:'60000000-0000-0000-0000-000000000001',title:'Solicitar orçamento',created_by:ids.other}
 let item=await rpc(db,'zimob_occurrence_task',input)
 assert.equal(item.created_by,ids.owner);assert.equal(item.version,1);assert.equal(item.done,false)
 assert.equal((await rpc(db,'zimob_occurrence_task',input)).id,item.id)
 assert.equal((await db.query('SELECT * FROM rental_occurrence_task')).rows.length,1)
 await assert.rejects(rpc(db,'zimob_occurrence_task',{...input,title:'Alterar silenciosamente'}),/já existe/)
 await assert.rejects(rpc(db,'zimob_occurrence_task',{action:'complete',id:item.id,expected:0}),/atualizada/)
 item=await rpc(db,'zimob_occurrence_task',{action:'complete',id:item.id,expected:item.version})
 assert.equal(item.done,true);assert.equal(item.completed_by,ids.owner);assert.ok(item.completed_at)
 const eventsBefore=(await db.query<{count:number}>('SELECT count(*)::int as count FROM rental_occurrence_event WHERE occurrence_id=$1',[occ.id])).rows[0].count
 assert.equal((await rpc(db,'zimob_occurrence_task',{action:'complete',id:item.id,expected:item.version})).version,item.version)
 assert.equal((await db.query<{count:number}>('SELECT count(*)::int as count FROM rental_occurrence_event WHERE occurrence_id=$1',[occ.id])).rows[0].count,eventsBefore)
 await assert.rejects(rpc(db,'zimob_occurrence_task',{action:'reopen',id:item.id,expected:item.version,note:'x'}),/justificativa/)
 const completedVersion=item.version
 item=await rpc(db,'zimob_occurrence_task',{action:'reopen',id:item.id,expected:item.version,note:'Orçamento precisa de correção'})
 assert.equal(item.done,false);assert.equal(item.completed_by,null)
 await assert.rejects(rpc(db,'zimob_occurrence_task',{action:'archive',id:item.id,expected:completedVersion,note:'Remover da rotina'}),/atualizada/)
 item=await rpc(db,'zimob_occurrence_task',{action:'archive',id:item.id,expected:item.version,note:'Tarefa substituída'})
 assert.equal(item.archived,true)
 await assert.rejects(rpc(db,'zimob_occurrence_task',{action:'complete',id:item.id,expected:item.version}),/arquivada/)
 item=await rpc(db,'zimob_occurrence_task',{action:'restore',id:item.id,expected:item.version,note:'Retomar tarefa'})
 assert.equal(item.archived,false)
 await assert.rejects(db.query("UPDATE rental_occurrence_task SET done=true WHERE id=$1",[item.id]),/permission/)
 await assert.rejects(db.query('DELETE FROM rental_occurrence_task'),/permission/)
 assert.equal((await db.query<{can:boolean}>("SELECT has_table_privilege('authenticated','rental_occurrence_task','TRUNCATE') as can")).rows[0].can,false)
 const events=(await db.query<{body:string,actor_id:string,actor_name:string}>('SELECT body,actor_id,actor_name FROM rental_occurrence_event WHERE occurrence_id=$1 ORDER BY created_at',[occ.id])).rows
 assert.ok(events.some(e=>e.body.includes('Orçamento precisa de correção')))
 assert.ok(events.every(e=>e.actor_id===ids.owner&&e.actor_name==='owner@example.com'))
 for(let n=2;n<=50;n++) await rpc(db,'zimob_occurrence_task',{action:'add',occurrence_id:occ.id,id:`60000000-0000-0000-0000-${String(n).padStart(12,'0')}`,title:`Tarefa ${n}`})
 const overflow={action:'add',occurrence_id:occ.id,id:'60000000-0000-0000-0000-000000000051',title:'Tarefa adicional'}
 await assert.rejects(rpc(db,'zimob_occurrence_task',overflow),/50 tarefas/)
 item=await rpc(db,'zimob_occurrence_task',{action:'archive',id:item.id,expected:item.version,note:'Abrir espaço para outra tarefa'})
 await rpc(db,'zimob_occurrence_task',overflow)
 await assert.rejects(rpc(db,'zimob_occurrence_task',{action:'restore',id:item.id,expected:item.version,note:'Restaurar tarefa'}),/50 tarefas/)
 await assert.rejects(rpc(db,'zimob_occurrence_task',{action:'invalid',id:item.id}),/inválida/)
 await login(db,ids.other)
 assert.equal((await db.query('SELECT * FROM rental_occurrence_task')).rows.length,0)
 await assert.rejects(rpc(db,'zimob_occurrence_task',{action:'complete',id:item.id,expected:item.version}),/permissão/)
 await assert.rejects(rpc(db,'zimob_occurrence_task',{...input,id:'60000000-0000-0000-0000-000000000002'}),/permissão/)
 await login(db,ids.broker)
 assert.equal((await db.query('SELECT * FROM rental_occurrence_task')).rows.length,0)
 await assert.rejects(rpc(db,'zimob_occurrence_task',{action:'complete',id:item.id,expected:item.version}),/permissão/)
 }finally{await db.close()}
})

test('Reparo: comprovante privado, crédito único, totais e fechamento protegido',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner)
 const landlord=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Locador reparo',ARRAY['locador']) RETURNING id",[ids.a])).rows[0].id
 const tenant=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Locatário reparo',ARRAY['locatario']) RETURNING id",[ids.a])).rows[0].id
 const contract=(await db.query<{id:string}>("INSERT INTO rental_contract(company_id,code,property_id,landlord_id,tenant_id,start_date,end_date,rent,admin_rate,proration,due_day,due_month_offset) VALUES($1,'CT-REPARO',$2,$3,$4,'2026-01-01','2026-12-31',1000,6,'actual_days',10,1) RETURNING id",[ids.a,ids.pa,landlord,tenant])).rows[0].id
 await db.query("UPDATE rental_contract SET status='active' WHERE id=$1",[contract])
 let occ=await rpc(db,'zimob_save_occurrence',{contract_id:contract,title:'Reparo torneira',description:'Vazamento reparado na cozinha',category:'hydraulic',priority:'normal',requester:'tenant',responsible:'Atendimento'})
 const doc=(await db.query<{id:string,object_path:string}>("INSERT INTO rental_document(company_id,occurrence_id,title,file_name,mime_type,file_size) VALUES($1,$2,'Recibo reparo','recibo.pdf','application/pdf',123) RETURNING id,object_path",[ids.a,occ.id])).rows[0]
 await assert.rejects(db.query("UPDATE rental_document SET status='ready' WHERE id=$1",[doc.id]),/arquivo/)
 await db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('rental-documents',$1)",[doc.object_path])
 await db.query("UPDATE rental_document SET status='ready' WHERE id=$1",[doc.id])
 await assert.rejects(db.query("UPDATE rental_document SET occurrence_id=null,property_id=$1 WHERE id=$2",[ids.pa,doc.id]),/imutáveis/)
 const create=()=>({occurrence_id:occ.id,expected:occ.updated_at,document_id:doc.id,month:'2026-03',amount:150,reason:'Reparo pago pelo inquilino e autorizado',paid_by_tenant:true})
 await assert.rejects(rpc(db,'zimob_create_repair_credit',create()),/concluída/)
 occ=await rpc(db,'zimob_save_occurrence',{id:occ.id,expected:occ.updated_at,status:'approved',estimated_cost:150,cost_party:'landlord',note:'Proprietário autorizou orçamento'})
 occ=await rpc(db,'zimob_save_occurrence',{id:occ.id,expected:occ.updated_at,status:'completed',note:'Serviço realizado e recibo anexado'})
 await assert.rejects(rpc(db,'zimob_create_repair_credit',{...create(),amount:151}),/aprovado/)
 await assert.rejects(rpc(db,'zimob_create_repair_credit',{...create(),paid_by_tenant:false}),/inquilino/)
 await assert.rejects(rpc(db,'zimob_create_repair_credit',{...create(),month:'2027-01'}),/período/)
 await assert.rejects(rpc(db,'zimob_create_repair_credit',{...create(),expected:'2026-01-01T00:00:00Z'}),/atualizada/)
 const wrongOcc=await rpc(db,'zimob_save_occurrence',{contract_id:contract,title:'Outro reparo',description:'Ocorrência diferente para prova',category:'electrical',priority:'normal',requester:'tenant',responsible:'Atendimento'})
 const wrongDoc=(await db.query<{id:string,object_path:string}>("INSERT INTO rental_document(company_id,occurrence_id,title,file_name,mime_type,file_size) VALUES($1,$2,'Outro recibo','outro.pdf','application/pdf',123) RETURNING id,object_path",[ids.a,wrongOcc.id])).rows[0]
 await db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('rental-documents',$1)",[wrongDoc.object_path])
 await db.query("UPDATE rental_document SET status='ready' WHERE id=$1",[wrongDoc.id])
 await assert.rejects(rpc(db,'zimob_create_repair_credit',{...create(),document_id:wrongDoc.id}),/comprovante/)
 const credit=await rpc(db,'zimob_create_repair_credit',create())
 assert.equal(credit.debtor,'landlord');assert.equal(credit.approval_snapshot.occurrence.approved_by,ids.owner)
 assert.equal((await rpc(db,'zimob_create_repair_credit',create())).id,credit.id)
 await assert.rejects(rpc(db,'zimob_create_repair_credit',{...create(),month:'2026-04'}),/vigente/)
 const input={contract_id:contract,month:'2026-03'}
 let preview=await rpc(db,'zimob_rental_preview',input)
 assert.equal(preview.tenant_total,850);assert.equal(preview.owner_total,790);assert.equal(preview.agency_total,60)
 assert.equal(preview.lines.at(-1).credit_id,credit.id)
 const closed=await rpc(db,'zimob_close_rental',{...input,expected:await rpc(db,'zimob_rental_review',input)})
 await assert.rejects(rpc(db,'zimob_cancel_repair_credit',{id:credit.id,reason:'Corrigir valor'}),/fechada/)
 await db.query("UPDATE rental_document SET archived=true WHERE id=$1",[doc.id])
 assert.equal((await rpc(db,'zimob_rental_preview',input)).tenant_total,850)
 assert.equal((await db.query<{snapshot:any}>('SELECT snapshot FROM rental_closing WHERE id=$1',[closed.id])).rows[0].snapshot.preview.tenant_total,850)
 await rpc(db,'zimob_cancel_rental_closing',{id:closed.id,reason:'Revisão autorizada'})
 await rpc(db,'zimob_cancel_repair_credit',{id:credit.id,reason:'Comprovante incorreto; revisar'})
 assert.equal((await rpc(db,'zimob_rental_preview',input)).tenant_total,1000)
 await assert.rejects(rpc(db,'zimob_create_repair_credit',create()),/comprovante/)
 await db.query("UPDATE rental_document SET archived=false WHERE id=$1",[doc.id])
 const replacement=await rpc(db,'zimob_create_repair_credit',{...create(),amount:100})
 assert.equal((await rpc(db,'zimob_rental_preview',input)).tenant_total,900)
 await rpc(db,'zimob_cancel_repair_credit',{id:replacement.id,reason:'Custo assumido pela imobiliária'})
 occ=await rpc(db,'zimob_save_occurrence',{id:occ.id,expected:occ.updated_at,cost_party:'agency',note:'Imobiliária assumirá este custo'})
 occ=await rpc(db,'zimob_save_occurrence',{id:occ.id,expected:occ.updated_at,status:'approved',note:'Imobiliária autorizou orçamento'})
 occ=await rpc(db,'zimob_save_occurrence',{id:occ.id,expected:occ.updated_at,status:'completed',note:'Reparo concluído e conferido'})
 await rpc(db,'zimob_create_repair_credit',{...create(),amount:100})
 preview=await rpc(db,'zimob_rental_preview',input)
 assert.equal(preview.tenant_total,900);assert.equal(preview.owner_total,940);assert.equal(preview.agency_total,-40)
 await assert.rejects(db.query('DELETE FROM rental_repair_credit'),/permission/)
 await login(db,ids.other)
 assert.equal((await db.query('SELECT * FROM rental_repair_credit')).rows.length,0)
 assert.equal((await db.query('SELECT * FROM rental_document WHERE occurrence_id=$1',[occ.id])).rows.length,0)
 await assert.rejects(rpc(db,'zimob_create_repair_credit',create()),/permissão/)
 await assert.rejects(db.query("INSERT INTO rental_document(company_id,occurrence_id,title,file_name,mime_type,file_size) VALUES($1,$2,'Recibo','x.pdf','application/pdf',123)",[ids.b,occ.id]))
 await login(db,ids.broker)
 assert.equal((await db.query('SELECT * FROM rental_repair_credit')).rows.length,0)
 }finally{await db.close()}
})

test('Fechamentos pendentes: vigência, aprovação, cancelamento e permissões',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner);
 const person=async(name:string,role:string)=>(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf',$2,ARRAY[$3]) RETURNING id",[ids.a,name,role])).rows[0].id;
 const owner=await person('Locador pendência','locador'),tenant=await person('Locatário pendência','locatario');
 const contract=(await db.query<{id:string}>("INSERT INTO rental_contract(company_id,code,property_id,landlord_id,tenant_id,start_date,end_date,rent,admin_rate,proration,due_day,due_month_offset) VALUES($1,'CT-PENDENTE',$2,$3,$4,'2026-01-01','2026-12-31',1000,6,'actual_days',10,1) RETURNING id",[ids.a,ids.pa,owner,tenant])).rows[0].id;
 const input={company_id:ids.a,month:'2026-03',page:0};
 assert.equal((await rpc(db,'zimob_pending_rental_closings',input)).count,0);
 await db.query("UPDATE rental_contract SET status='active' WHERE id=$1",[contract]);
 let pending=await rpc(db,'zimob_pending_rental_closings',input);assert.equal(pending.count,1);assert.equal(pending.rows[0].landlord_name,'Locador pendência');
 assert.equal((await rpc(db,'zimob_pending_rental_closings',{...input,status:'active'})).count,1);
 assert.equal((await rpc(db,'zimob_pending_rental_closings',{...input,status:'ended'})).count,0);
 await assert.rejects(rpc(db,'zimob_pending_rental_closings',{...input,status:'draft'}),/situação/);
 assert.equal((await rpc(db,'zimob_pending_rental_closings',{...input,code:'CT-PENDENTE'})).count,1);
 assert.equal((await rpc(db,'zimob_pending_rental_closings',{...input,code:'CT-PEND'})).count,0);
 assert.equal((await rpc(db,'zimob_pending_rental_closings',{...input,code:'ct-pendente'})).count,0);
 assert.equal((await rpc(db,'zimob_pending_rental_closings',{...input,code:'OUTRO'})).rows.length,0);
 assert.equal((await rpc(db,'zimob_pending_rental_closings',{...input,code:'CT-PENDENTE',page:1})).count,1);
 assert.equal((await rpc(db,'zimob_pending_rental_closings',{...input,code:'CT-PENDENTE',page:1})).rows.length,0);
 const expected=await rpc(db,'zimob_rental_review',{contract_id:contract,month:'2026-03'});
 const closing=await rpc(db,'zimob_close_rental',{contract_id:contract,month:'2026-03',expected});
 assert.equal((await rpc(db,'zimob_pending_rental_closings',input)).count,0);
 await rpc(db,'zimob_cancel_rental_closing',{id:closing.id,reason:'Conferir alterações'});
 assert.equal((await rpc(db,'zimob_pending_rental_closings',input)).count,1);
 await db.query("UPDATE rental_contract SET status='ended',termination_date='2026-03-15' WHERE id=$1",[contract]);
 assert.equal((await rpc(db,'zimob_pending_rental_closings',{...input,status:'ended',code:'CT-PENDENTE'})).count,1);
 assert.equal((await rpc(db,'zimob_pending_rental_closings',{...input,status:'active'})).count,0);
 assert.equal((await rpc(db,'zimob_pending_rental_closings',input)).count,1);
 assert.equal((await rpc(db,'zimob_pending_rental_closings',{...input,month:'2026-04'})).count,0);
 assert.equal((await rpc(db,'zimob_pending_rental_closings',{...input,month:'2025-12'})).count,0);
 await assert.rejects(rpc(db,'zimob_pending_rental_closings',{...input,month:'2026-13'}),/competência/);
 await assert.rejects(rpc(db,'zimob_pending_rental_closings',{...input,page:-1}),/página/);
 await login(db,ids.other);await assert.rejects(rpc(db,'zimob_pending_rental_closings',input),/permissão/);
 await login(db,ids.broker);await assert.rejects(rpc(db,'zimob_pending_rental_closings',input),/permissão/);
 }finally{await db.close()}
});

test('Documentos do contrato: vínculo exclusivo, versões preservadas e acesso privado',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner);
 const person=async(name:string,role:string)=>(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf',$2,ARRAY[$3]) RETURNING id",[ids.a,name,role])).rows[0].id;
 const owner=await person('Locador documentos','locador'),tenant=await person('Locatário documentos','locatario');
 const contract=(await db.query<{id:string}>("INSERT INTO rental_contract(company_id,code,property_id,landlord_id,tenant_id,start_date,end_date,rent,admin_rate,proration,due_day,due_month_offset) VALUES($1,'CT-DOCS',$2,$3,$4,'2026-01-01','2026-12-31',1000,6,'actual_days',10,1) RETURNING id",[ids.a,ids.pa,owner,tenant])).rows[0].id;
 const doc=(await db.query<{id:string,object_path:string}>("INSERT INTO rental_document(company_id,contract_id,title,file_name,mime_type,file_size) VALUES($1,$2,'Contrato assinado','contrato.pdf','application/pdf',123) RETURNING id,object_path",[ids.a,contract])).rows[0];
 assert.equal(doc.object_path,ids.a+'/'+doc.id+'/file');
 await assert.rejects(db.query("INSERT INTO rental_document(company_id,contract_id,person_id,title,file_name,mime_type,file_size) VALUES($1,$2,$3,'Ambíguo','a.pdf','application/pdf',123)",[ids.a,contract,tenant]));
 await assert.rejects(db.query("UPDATE rental_document SET contract_id=null,person_id=$1 WHERE id=$2",[tenant,doc.id]),/imutáveis/);
 await assert.rejects(db.query("UPDATE rental_document SET status='ready' WHERE id=$1",[doc.id]),/recebido/);
 await db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('rental-documents',$1)",[doc.object_path]);
 await db.query("UPDATE rental_document SET status='ready' WHERE id=$1",[doc.id]);
 await db.query("UPDATE rental_document SET archived=true WHERE id=$1",[doc.id]);
 await db.query("INSERT INTO rental_document(company_id,contract_id,title,file_name,mime_type,file_size) VALUES($1,$2,'Novo contrato','contrato-v2.pdf','application/pdf',124)",[ids.a,contract]);
 assert.equal((await db.query('SELECT * FROM rental_document WHERE contract_id=$1',[contract])).rows.length,2);
 await login(db,ids.other);assert.equal((await db.query('SELECT * FROM rental_document WHERE contract_id=$1',[contract])).rows.length,0);
 await assert.rejects(db.query("INSERT INTO rental_document(company_id,contract_id,title,file_name,mime_type,file_size) VALUES($1,$2,'Outro contrato','a.pdf','application/pdf',123)",[ids.b,contract]));
 assert.equal((await db.query('SELECT * FROM storage.objects WHERE name=$1',[doc.object_path])).rows.length,0);
 await login(db,ids.broker);assert.equal((await db.query('SELECT * FROM rental_document WHERE contract_id=$1',[contract])).rows.length,0);
 }finally{await db.close()}
});

test('Parcelamento assistido: cobra exatamente as competências previstas sem mudar administração',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner);
 const person=async(name:string,role:string)=>(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf',$2,ARRAY[$3]) RETURNING id",[ids.a,name,role])).rows[0].id;
 const owner=await person('Locador parcelas','locador'),tenant=await person('Locatário parcelas','locatario');
 const contract=(await db.query<{id:string}>("INSERT INTO rental_contract(company_id,code,property_id,landlord_id,tenant_id,start_date,end_date,rent,admin_rate,proration,due_day,due_month_offset) VALUES($1,'CT-PARCELAS',$2,$3,$4,'2026-01-01','2027-12-31',1000,6,'actual_days',10,1) RETURNING id",[ids.a,ids.pa,owner,tenant])).rows[0].id;
 await db.query("INSERT INTO rental_charge(company_id,contract_id,title,amount,debtor,creditor,start_month,end_month,prorate) VALUES($1,$2,'Encargo em três parcelas',100.01,'tenant','landlord',$3,$4,false)",[ids.a,contract,'2026-12-01',installmentEndMonth('2026-12',3)+'-01']);
 for (const month of ['2026-12','2027-01','2027-02']) {
  const preview=await rpc(db,'zimob_rental_preview',{contract_id:contract,month});
  assert.equal(preview.tenant_total,1100.01);assert.equal(preview.owner_total,1040.01);assert.equal(preview.admin_fee,60);
  assert.equal(preview.lines.filter((line:{title:string})=>line.title==='Encargo em três parcelas').length,1);
 }
 for (const month of ['2026-11','2027-03']) assert.equal((await rpc(db,'zimob_rental_preview',{contract_id:contract,month})).tenant_total,1000);
 }finally{await db.close()}
});

test('Locações: prévia proporcional, vigência dos encargos e encerramento histórico',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner)
 const owner=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Locador teste',ARRAY['locador']) RETURNING id",[ids.a])).rows[0].id
 const tenant=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Locatário teste',ARRAY['locatario']) RETURNING id",[ids.a])).rows[0].id
 const contract=(await db.query<{id:string}>("INSERT INTO rental_contract(company_id,code,property_id,landlord_id,tenant_id,start_date,end_date,rent,admin_rate,proration,due_day,due_month_offset) VALUES($1,'CT-001',$2,$3,$4,'2026-01-16','2026-12-31',3100,6,'actual_days',31,1) RETURNING id",[ids.a,ids.pa,owner,tenant])).rows[0].id
 await db.query("INSERT INTO rental_charge(company_id,contract_id,title,amount,debtor,creditor,start_month,end_month,prorate) VALUES($1,$2,'IPTU',100,'tenant','landlord','2026-02-01','2026-11-01',false)",[ids.a,contract])
 let result=await rpc(db,'zimob_rental_preview',{contract_id:contract,month:'2026-01'})
 assert.equal(result.days,16);assert.equal(result.rent,1600);assert.equal(result.admin_fee,96)
 assert.equal(result.tenant_total,1600);assert.equal(result.owner_total,1504);assert.equal(result.agency_total,96)
 assert.equal(result.due_date,'2026-02-28');assert.equal(result.lines.length,2)
 result=await rpc(db,'zimob_rental_preview',{contract_id:contract,month:'2026-02'})
 assert.equal(result.tenant_total,3200);assert.equal(result.owner_total,3014)
 await db.query("UPDATE rental_contract SET status='active' WHERE id=$1",[contract])
 await assert.rejects(db.query('UPDATE rental_contract SET rent=1 WHERE id=$1',[contract]),/termos/)
 await db.query("UPDATE rental_contract SET status='ended',termination_date='2026-02-14' WHERE id=$1",[contract])
 result=await rpc(db,'zimob_rental_preview',{contract_id:contract,month:'2026-02'})
 assert.equal(result.rent,1550);assert.equal(result.tenant_total,1650)
 result=await rpc(db,'zimob_rental_preview',{contract_id:contract,month:'2026-03'})
 assert.equal(result.tenant_total,0);assert.equal(result.lines.length,0)
 await assert.rejects(rpc(db,'zimob_rental_preview',{contract_id:contract,month:'2026-13'}),/competência/)
 await login(db,ids.other)
 await assert.rejects(rpc(db,'zimob_rental_preview',{contract_id:contract,month:'2026-01'}),/encontrado/)
 await login(db,ids.broker)
 assert.equal((await db.query('SELECT * FROM rental_contract')).rows.length,0)
 assert.equal((await db.query('SELECT * FROM rental_charge')).rows.length,0)
 }finally{await db.close()}
})

test('Locações: integral, ano bissexto, créditos, vínculos e proteção dos termos',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner)
 const landlord=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Locador',ARRAY['proprietario']) RETURNING id",[ids.a])).rows[0].id
 const tenant=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Locatário',ARRAY['locatario']) RETURNING id",[ids.a])).rows[0].id
 const sql="INSERT INTO rental_contract(company_id,code,property_id,landlord_id,tenant_id,start_date,end_date,rent,admin_rate,proration,due_day,due_month_offset) VALUES($1,$2,$3,$4,$5,'2028-02-29','2028-03-31',1000,0,'full_month',31,0) RETURNING id"
 const contract=(await db.query<{id:string}>(sql,[ids.a,'CT-B',ids.pa,landlord,tenant])).rows[0].id
 await assert.rejects(db.query(sql,[ids.a,'CT-B',ids.pa,landlord,tenant]),/unique|duplicate/)
 await assert.rejects(db.query(sql,[ids.a,'CT-X',ids.pb,landlord,tenant]))
 await assert.rejects(db.query(sql,[ids.a,'CT-X',ids.pa,tenant,landlord]),/locador/)
 await assert.rejects(db.query("UPDATE rental_contract SET status='ended',termination_date='2028-03-01' WHERE id=$1",[contract]),/Transição/)
 await db.query("INSERT INTO rental_charge(company_id,contract_id,title,amount,debtor,creditor,start_month,end_month,prorate) VALUES($1,$2,'Crédito negociado',290,'landlord','tenant','2028-02-01','2028-02-01',true)",[ids.a,contract])
 const preview=await rpc(db,'zimob_rental_preview',{contract_id:contract,month:'2028-02'})
 assert.equal(preview.days,1);assert.equal(preview.rent,1000);assert.equal(preview.due_date,'2028-02-29')
 assert.equal(preview.tenant_total,990);assert.equal(preview.owner_total,990);assert.equal(preview.agency_total,0)
 await db.query("UPDATE rental_contract SET proration='actual_days',admin_rate=6 WHERE id=$1",[contract])
 const fractional=await rpc(db,'zimob_rental_preview',{contract_id:contract,month:'2028-02'})
 assert.equal(fractional.rent,34.48);assert.equal(fractional.admin_fee,2.07)
 assert.equal(fractional.tenant_total,24.48);assert.equal(fractional.owner_total,22.41);assert.equal(fractional.agency_total,2.07)
 assert.equal((await rpc(db,'zimob_rental_preview',{contract_id:contract,month:'2028-01'})).days,0)
 await db.query('UPDATE person SET archived=true WHERE id=$1',[tenant])
 await assert.rejects(db.query("UPDATE rental_contract SET status='active' WHERE id=$1",[contract]),/locatário/)
 await db.query('UPDATE person SET archived=false WHERE id=$1',[tenant])
 await db.query("UPDATE rental_contract SET status='active' WHERE id=$1",[contract])
 await assert.rejects(db.query("UPDATE rental_contract SET status='draft' WHERE id=$1",[contract]),/Transição/)
 await db.query("UPDATE rental_contract SET status='ended',termination_date='2028-03-01' WHERE id=$1",[contract])
 await assert.rejects(db.query("UPDATE rental_contract SET termination_date='2028-03-02' WHERE id=$1",[contract]),/Transição/)
 assert.ok((await db.query('SELECT * FROM registry_audit WHERE record_id=$1',[contract])).rows.length>=3)
 await login(db,ids.master);await db.exec('RESET ROLE');await db.query("UPDATE company SET status='blocked' WHERE id=$1",[ids.a])
 await login(db,ids.owner)
 await assert.rejects(rpc(db,'zimob_rental_preview',{contract_id:contract,month:'2028-02'}),/encontrado/)
 }finally{await db.close()}
})

test('Exceções: altera apenas a competência escolhida e preserva a regra mensal',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner)
 const landlord=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Locador exceção',ARRAY['locador']) RETURNING id",[ids.a])).rows[0].id
 const tenant=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Locatário exceção',ARRAY['locatario']) RETURNING id",[ids.a])).rows[0].id
 const contract=(await db.query<{id:string}>("INSERT INTO rental_contract(company_id,code,property_id,landlord_id,tenant_id,start_date,end_date,rent,admin_rate,proration,due_day,due_month_offset) VALUES($1,'EX-1',$2,$3,$4,'2026-01-01','2026-12-31',1000,6,'actual_days',10,1) RETURNING id",[ids.a,ids.pa,landlord,tenant])).rows[0].id
 const charge=(await db.query<{id:string}>("INSERT INTO rental_charge(company_id,contract_id,title,amount,debtor,creditor,start_month,end_month,prorate) VALUES($1,$2,'IPTU',100,'tenant','landlord','2026-02-01','2026-11-01',true) RETURNING id",[ids.a,contract])).rows[0].id
 const exception=(await db.query<{id:string}>("INSERT INTO rental_charge_exception(company_id,charge_id,month,action,reason) VALUES($1,$2,'2026-03-01','skip','Isento por acordo') RETURNING id",[ids.a,charge])).rows[0].id
 const preview=(month:string)=>rpc(db,'zimob_rental_preview',{contract_id:contract,month})
 assert.equal((await preview('2026-02')).tenant_total,1100)
 assert.equal((await preview('2026-03')).tenant_total,1000)
 assert.equal((await preview('2026-04')).tenant_total,1100)
 await db.query("UPDATE rental_charge_exception SET action='replace',amount=45.67 WHERE id=$1",[exception])
 const replaced=await preview('2026-03');assert.equal(replaced.tenant_total,1045.67)
 assert.equal(replaced.lines.at(-1).basis,'Ajuste da competência: Isento por acordo')
 await db.query('UPDATE rental_charge_exception SET archived=true WHERE id=$1',[exception])
 assert.equal((await preview('2026-03')).tenant_total,1100)
 await assert.rejects(db.query("INSERT INTO rental_charge_exception(company_id,charge_id,month,action,reason) VALUES($1,$2,'2026-03-01','skip','Duplicada')",[ids.a,charge]),/duplicate|unique/)
 await assert.rejects(db.query("INSERT INTO rental_charge_exception(company_id,charge_id,month,action,reason) VALUES($1,$2,'2026-01-01','skip','Fora da vigência')",[ids.a,charge]),/vigência/)
 await db.query("UPDATE rental_contract SET start_date='2026-03-16' WHERE id=$1",[contract])
 await db.query('UPDATE rental_charge_exception SET archived=false WHERE id=$1',[exception])
 const partial=await preview('2026-03');assert.equal(partial.rent,516.13);assert.equal(partial.lines.at(-1).amount,45.67)
 assert.equal(partial.tenant_total,561.80)
 await assert.rejects(db.query('UPDATE rental_charge_exception SET amount=-1 WHERE id=$1',[exception]))
 await assert.rejects(db.query("UPDATE rental_charge_exception SET month='2026-04-01' WHERE id=$1",[exception]),/imutáveis/)
 await db.query('UPDATE rental_charge SET archived=true WHERE id=$1',[charge])
 assert.equal((await preview('2026-03')).tenant_total,516.13)
 await login(db,ids.other)
 assert.equal((await db.query('SELECT * FROM rental_charge_exception')).rows.length,0)
 await assert.rejects(db.query("INSERT INTO rental_charge_exception(company_id,charge_id,month,action,reason) VALUES($1,$2,'2026-03-01','skip','Outra empresa')",[ids.b,charge]))
 await login(db,ids.broker)
 assert.equal((await db.query('SELECT * FROM rental_charge_exception')).rows.length,0)
 }finally{await db.close()}
})

test('Fechamento: conferência, imutabilidade, repetição e revisão após cancelamento',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner)
 const landlord=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Locador fechamento',ARRAY['locador']) RETURNING id",[ids.a])).rows[0].id
 const tenant=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Locatário fechamento',ARRAY['locatario']) RETURNING id",[ids.a])).rows[0].id
 const id=(await db.query<{id:string}>("INSERT INTO rental_contract(company_id,code,property_id,landlord_id,tenant_id,start_date,end_date,rent,admin_rate,proration,due_day,due_month_offset) VALUES($1,'CLOSE-1',$2,$3,$4,'2026-01-01','2026-12-31',1000,6,'actual_days',10,1) RETURNING id",[ids.a,ids.pa,landlord,tenant])).rows[0].id
 const input={contract_id:id,month:'2026-03'}
 const review=()=>rpc(db,'zimob_rental_review',input)
 let snapshot=await review()
 await assert.rejects(rpc(db,'zimob_close_rental',{...input,expected:snapshot}),/rascunho/)
 await db.query("UPDATE rental_contract SET status='active' WHERE id=$1",[id])
 snapshot=await review()
 const charge=(await db.query<{id:string}>("INSERT INTO rental_charge(company_id,contract_id,title,amount,debtor,creditor,start_month,end_month,prorate) VALUES($1,$2,'IPTU',100,'tenant','landlord','2026-02-01','2026-11-01',false) RETURNING id",[ids.a,id])).rows[0].id
 await assert.rejects(rpc(db,'zimob_close_rental',{...input,expected:snapshot}),/mudaram/)
 snapshot=await review()
 const closed=await rpc(db,'zimob_close_rental',{...input,expected:snapshot})
 assert.equal(closed.snapshot.preview.tenant_total,1100);assert.equal(closed.revision,1)
 assert.equal((await rpc(db,'zimob_close_rental',{...input,expected:snapshot})).id,closed.id)
 await db.query('UPDATE rental_charge SET amount=200 WHERE id=$1',[charge])
 assert.equal((await review()).preview.tenant_total,1200)
 assert.equal((await db.query<{snapshot:any}>('SELECT snapshot FROM rental_closing WHERE id=$1',[closed.id])).rows[0].snapshot.preview.tenant_total,1100)
 await assert.rejects(db.query("UPDATE rental_closing SET snapshot='{}' WHERE id=$1",[closed.id]),/permission denied/)
 await assert.rejects(db.query('DELETE FROM rental_closing WHERE id=$1',[closed.id]),/permission denied/)
 await assert.rejects(rpc(db,'zimob_cancel_rental_closing',{id:closed.id,reason:' '}),/motivo/)
 await rpc(db,'zimob_cancel_rental_closing',{id:closed.id,reason:'Revisar IPTU combinado'})
 const next=await rpc(db,'zimob_close_rental',{...input,expected:await review()})
 assert.equal(next.revision,2);assert.equal(next.snapshot.preview.tenant_total,1200)
 assert.equal((await db.query('SELECT * FROM rental_closing')).rows.length,2)
 await login(db,ids.other)
 assert.equal((await db.query('SELECT * FROM rental_closing')).rows.length,0)
 await assert.rejects(rpc(db,'zimob_close_rental',{...input,expected:snapshot}),/permissão|encontrado/)
 await assert.rejects(rpc(db,'zimob_cancel_rental_closing',{id:next.id,reason:'Outra empresa'}),/permissão|encontrado/)
 await login(db,ids.broker)
 assert.equal((await db.query('SELECT * FROM rental_closing')).rows.length,0)
 await assert.rejects(rpc(db,'zimob_rental_review',input),/encontrado/)
 }finally{await db.close()}
})

test('Conferência inclui três encargos salvos após a primeira consulta',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner)
 assert.match((await db.query<{code:string}>('SELECT code FROM property WHERE id=$1',[ids.pa])).rows[0].code,/^AP \d{3,}$/)
 const landlord=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Locador encargos',ARRAY['locador']) RETURNING id",[ids.a])).rows[0].id
 const tenant=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Locatário encargos',ARRAY['locatario']) RETURNING id",[ids.a])).rows[0].id
 const contract=(await db.query<{id:string}>("INSERT INTO rental_contract(company_id,code,property_id,landlord_id,tenant_id,start_date,end_date,rent,admin_rate,proration,due_day,due_month_offset) VALUES($1,'ENC-TEST',$2,$3,$4,'2026-01-01','2026-12-31',1000,6,'full_month',10,1) RETURNING id",[ids.a,ids.pa,landlord,tenant])).rows[0].id
 await db.query("UPDATE rental_contract SET status='active' WHERE id=$1",[contract])
 const input={contract_id:contract,month:'2026-03'}
 const original=await rpc(db,'zimob_rental_review',input)
 assert.equal(original.preview.tenant_total,1000)
 for(const [title,amount] of [['IPTU',100],['Seguro incêndio',30],['Condomínio',200]]){
 await db.query("INSERT INTO rental_charge(company_id,contract_id,title,amount,debtor,creditor,start_month,end_month,prorate) VALUES($1,$2,$3,$4,'tenant','landlord','2026-03-01','2026-03-01',false)",[ids.a,contract,title,amount])
 }
 const updated=await rpc(db,'zimob_rental_review',input)
 assert.equal(updated.preview.lines.length,5)
 assert.equal(updated.preview.tenant_total,1330)
 assert.equal(updated.preview.owner_total,1270)
 await assert.rejects(rpc(db,'zimob_close_rental',{...input,expected:original}),/mudaram/)
 const closed=await rpc(db,'zimob_close_rental',{...input,expected:updated})
 assert.equal(closed.snapshot.preview.tenant_total,1330)
 const cash=(await db.query<{id:string}>("INSERT INTO rental_cash_entry(company_id,closing_id,kind,amount,paid_on,reference) VALUES($1,$2,'receipt',1330,current_date,'Comprovante teste') RETURNING id",[ids.a,closed.id])).rows[0].id
 await assert.rejects(db.query("UPDATE rental_cash_entry SET amount=1 WHERE id=$1",[cash]),/permission/)
 await assert.rejects(db.query("INSERT INTO rental_cash_entry(company_id,closing_id,kind,amount,paid_on,reference,reverses_id) VALUES($1,$2,'receipt',1,current_date,'Estorno inválido',$3)",[ids.a,closed.id,cash]),/corresponder/)
 await db.query("INSERT INTO rental_cash_entry(company_id,closing_id,kind,amount,paid_on,reference,reverses_id) VALUES($1,$2,'receipt',1330,current_date,'Correção comprovante',$3)",[ids.a,closed.id,cash])
 await assert.rejects(db.query("INSERT INTO rental_cash_entry(company_id,closing_id,kind,amount,paid_on,reference,reverses_id) VALUES($1,$2,'receipt',1330,current_date,'Repetição estorno',$3)",[ids.a,closed.id,cash]),/unique|duplicate/)
 assert.equal((await rpc(db,'zimob_rental_review',{...input,month:'2026-04'})).preview.tenant_total,1000)
 const second=(await db.query<{id:string}>("INSERT INTO rental_contract(company_id,code,property_id,landlord_id,tenant_id,start_date,end_date,rent,admin_rate,proration,due_day,due_month_offset,letting_rate,waive_first_admin) VALUES($1,'FIRST-TEST',$2,$3,$4,'2026-01-16','2026-12-31',1000,6,'full_month',10,1,100,true) RETURNING id",[ids.a,ids.pa,landlord,tenant])).rows[0].id
 const first=await rpc(db,'zimob_rental_preview',{contract_id:second,month:'2026-01'})
 assert.equal(first.admin_fee,0)
 assert.equal(first.owner_total,0)
 assert.equal(first.agency_total,1000)
 assert.equal(first.tenant_total,1000)
 const later=await rpc(db,'zimob_rental_preview',{contract_id:second,month:'2026-02'})
 assert.equal(later.admin_fee,60)
 assert.equal(later.owner_total,940)
 await db.query("UPDATE rental_contract SET proration='actual_days' WHERE id=$1",[second])
 const partial=await rpc(db,'zimob_rental_preview',{contract_id:second,month:'2026-01'})
 assert.equal(partial.rent,516.13)
 assert.equal(partial.admin_fee,0)
 assert.equal(partial.agency_total,516.13)
 assert.equal(partial.owner_total,0)
 await login(db,ids.other)
 await assert.rejects(rpc(db,'zimob_rental_preview',{contract_id:second,month:'2026-01'}),/encontrado/)
 assert.equal((await db.query('SELECT * FROM rental_cash_entry')).rows.length,0)
 await assert.rejects(db.query("INSERT INTO rental_cash_entry(company_id,closing_id,kind,amount,paid_on,reference) VALUES($1,$2,'receipt',1,current_date,'Outra imobiliária')",[ids.a,closed.id]),/policy|permission|encontrado/)
 }finally{await db.close()}
})

test('Contas: vínculo privado, histórico imutável e arquivamento',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner)
 const p=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Beneficiário teste',ARRAY['beneficiario']) RETURNING id",[ids.a])).rows[0]
 const bank=(await db.query<{id:string}>("INSERT INTO person_bank_account(company_id,person_id,bank,agency,account,account_type,holder_name,holder_document) VALUES($1,$2,'Banco teste','0001','123-4','corrente','Beneficiário teste','123.456.789-01') RETURNING id",[ids.a,p.id])).rows[0]
 assert.equal((await db.query<{holder_document:string}>('SELECT holder_document FROM person_bank_account')).rows[0].holder_document,'12345678901')
 await assert.rejects(db.query("UPDATE person_bank_account SET account='999' WHERE id=$1",[bank.id]),/imutáveis/)
 await db.query('UPDATE person_bank_account SET archived=true WHERE id=$1',[bank.id])
 assert.equal((await db.query('SELECT * FROM registry_audit WHERE record_id=$1',[bank.id])).rows.length,2)
 await assert.rejects(db.query('DELETE FROM person_bank_account WHERE id=$1',[bank.id]))
 await login(db,ids.broker)
 assert.equal((await db.query('SELECT * FROM person_bank_account')).rows.length,0)
 await login(db,ids.other)
 assert.equal((await db.query('SELECT * FROM person_bank_account')).rows.length,0)
 await assert.rejects(db.query("INSERT INTO person_bank_account(company_id,person_id,bank,agency,account,account_type,holder_name,holder_document) VALUES($1,$2,'Banco teste','1','2','corrente','Teste','12345678901')",[ids.b,p.id]))
 }finally{await db.close()}
})

test('Documentos: arquivo privado, confirmação de envio, isolamento e não sobrescrita',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner)
 const d=(await db.query<{id:string,object_path:string}>("INSERT INTO rental_document(company_id,property_id,title,file_name,mime_type,file_size) VALUES($1,$2,'Vistoria','vistoria.pdf','application/pdf',123) RETURNING id,object_path",[ids.a,ids.pa])).rows[0]
 await assert.rejects(db.query("UPDATE rental_document SET status='ready' WHERE id=$1",[d.id]),/arquivo/)
 await assert.rejects(db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('rental-documents',$1)",[ids.a+'/unregistered.pdf']))
 await db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('rental-documents',$1)",[d.object_path])
 await db.query("UPDATE rental_document SET status='ready' WHERE id=$1",[d.id])
 assert.equal((await db.query("SELECT * FROM storage.objects WHERE bucket_id='rental-documents'")).rows.length,1)
 assert.equal((await db.query("UPDATE storage.objects SET name='overwrite' WHERE bucket_id='rental-documents' RETURNING *")).rows.length,0)
 assert.equal((await db.query("DELETE FROM storage.objects WHERE bucket_id='rental-documents' RETURNING *")).rows.length,0)
 await assert.rejects(db.query("UPDATE rental_document SET property_id=$1 WHERE id=$2",[ids.pb,d.id]),/imutáveis/)
 await db.query('UPDATE rental_document SET archived=true WHERE id=$1',[d.id])
 await login(db,ids.other)
 assert.equal((await db.query('SELECT * FROM rental_document')).rows.length,0)
 assert.equal((await db.query("SELECT * FROM storage.objects WHERE bucket_id='rental-documents'")).rows.length,0)
 await assert.rejects(db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('rental-documents',$1)",[d.object_path]))
 await login(db,ids.broker)
 assert.equal((await db.query('SELECT * FROM rental_document')).rows.length,0)
 assert.equal((await db.query("SELECT * FROM storage.objects WHERE bucket_id='rental-documents'")).rows.length,0)
 await login(db,'','anon')
 await assert.rejects(db.query('SELECT * FROM rental_document'))
 await db.exec('RESET ROLE')
 assert.equal((await db.query<{public:boolean}>("SELECT public FROM storage.buckets WHERE id='rental-documents'")).rows[0].public,false)
 }finally{await db.close()}
})

test('Documentos: vínculos, limites, financeiro e suspensão',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner)
 const p=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Pessoa documentos',ARRAY['locatario']) RETURNING id",[ids.a])).rows[0]
 const insert="INSERT INTO rental_document(company_id,person_id,title,file_name,mime_type,file_size) VALUES($1,$2,'Anexo','anexo.pdf',$3,$4) RETURNING id,object_path"
 const d=(await db.query<{id:string,object_path:string}>(insert,[ids.a,p.id,'application/pdf',10])).rows[0]
 await assert.rejects(db.query(insert,[ids.a,p.id,'text/html',10]))
 await assert.rejects(db.query(insert,[ids.a,p.id,'application/pdf',10485761]))
 await assert.rejects(db.query(insert,[ids.a,p.id,'application/pdf',0]))
 await assert.rejects(db.query("INSERT INTO rental_document(company_id,property_id,title,file_name,mime_type,file_size) VALUES($1,$2,'Anexo','arquivo.pdf','application/pdf',10)",[ids.a,ids.pb]))
 await db.query('UPDATE person SET archived=true WHERE id=$1',[p.id])
 await assert.rejects(db.query(insert,[ids.a,p.id,'application/pdf',10]),/ativa/)
 await db.query('UPDATE rental_document SET archived=true WHERE id=$1',[d.id])
 await assert.rejects(db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('rental-documents',$1)",[d.object_path]))
 await db.query('UPDATE rental_document SET archived=false WHERE id=$1',[d.id])
 await db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('rental-documents',$1)",[d.object_path])
 await login(db,ids.master)
 await db.exec('RESET ROLE')
 await db.query("UPDATE company_user SET role='financeiro' WHERE user_id=$1",[ids.broker])
 await login(db,ids.broker)
 assert.equal((await db.query('SELECT * FROM rental_document')).rows.length,1)
 assert.equal((await db.query("SELECT * FROM storage.objects WHERE bucket_id='rental-documents'")).rows.length,1)
 await db.query("UPDATE rental_document SET status='ready' WHERE id=$1",[d.id])
 await assert.rejects(db.query("UPDATE rental_document SET status='pending' WHERE id=$1",[d.id]),/concluído/)
 await login(db,ids.master)
 await db.exec('RESET ROLE')
 await db.query("UPDATE company SET status='blocked' WHERE id=$1",[ids.a])
 await login(db,ids.owner)
 assert.equal((await db.query('SELECT * FROM rental_document')).rows.length,0)
 assert.equal((await db.query("SELECT * FROM storage.objects WHERE bucket_id='rental-documents'")).rows.length,0)
 }finally{await db.close()}
})

test('Pessoas: documento único por imobiliária, normalização e isolamento',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner)
 const p=(await db.query<{id:string,document:string}>("INSERT INTO person(company_id,kind,name,document,roles) VALUES($1,'pf','Pessoa A','123.456.789-01',ARRAY['proprietario']) RETURNING id,document",[ids.a])).rows[0]
 assert.equal(p.document,'12345678901')
 await assert.rejects(db.query("INSERT INTO person(company_id,kind,name,document,roles) VALUES($1,'pf','Duplicada','12345678901',ARRAY['locatario'])",[ids.a]),/unique|duplicate/)
 await login(db,ids.other)
 assert.equal((await db.query('SELECT * FROM person')).rows.length,0)
 await db.query("INSERT INTO person(company_id,kind,name,document,roles) VALUES($1,'pf','Pessoa B','12345678901',ARRAY['locatario'])",[ids.b])
 await login(db,ids.broker)
 assert.equal((await db.query('SELECT * FROM person')).rows.length,0)
 await assert.rejects(db.query("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Intruso',ARRAY['locatario'])",[ids.a]))
 await login(db,ids.owner)
 await db.query('UPDATE person SET archived=true WHERE id=$1',[p.id])
 assert.equal((await db.query('SELECT * FROM registry_audit WHERE record_id=$1',[p.id])).rows.length,2)
 await assert.rejects(db.query('DELETE FROM person WHERE id=$1',[p.id]))
 }finally{await db.close()}
})

test('Imóveis: gravação atômica preserva endereço e protege proprietário e códigos internos',async()=>{
 const db=await fixture();try{
 const p=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Proprietário',ARRAY['proprietario']) RETURNING id",[ids.a])).rows[0]
 await db.query("UPDATE property SET address=$1 WHERE id=$2",[JSON.stringify({street:'Rua A',number:'10',custom:'preservar'}),ids.pa])
 await login(db,ids.owner)
 await rpc(db,'zimob_save_property',{company_id:ids.a,id:ids.pa,property:{title:'Casa alterada',city:'Cidade'},internal:{owner_person_id:p.id,iptu_registration:'INTERNO-123'}})
 assert.deepEqual((await db.query<{address:object}>('SELECT address FROM property WHERE id=$1',[ids.pa])).rows[0].address,{street:'Rua A',number:'10',custom:'preservar',city:'Cidade'})
 await assert.rejects(rpc(db,'zimob_save_property',{company_id:ids.a,id:ids.pa,property:{title:'Não salvar'},internal:{owner_person_id:ids.other}}))
 assert.equal((await db.query<{title:string}>('SELECT title FROM property WHERE id=$1',[ids.pa])).rows[0].title,'Casa alterada')
 await login(db,ids.broker)
 assert.equal((await db.query('SELECT * FROM property_internal')).rows.length,0)
 await assert.rejects(rpc(db,'zimob_save_property',{company_id:ids.a,id:ids.pa,property:{title:'Inválido'},internal:{iptu_registration:'roubar'}}))
 await rpc(db,'zimob_save_property',{company_id:ids.a,id:ids.pa,property:{title:'Comercial'}})
 await login(db,'','anon')
 const catalog=await rpc(db,'zimob_public_api',{action:'catalog',slug:'agency-a'})
 assert.equal(JSON.stringify(catalog).includes('INTERNO-123'),false)
 assert.equal(JSON.stringify(catalog).includes(p.id),false)
 await login(db,ids.owner)
 await db.query('UPDATE person SET archived=true WHERE id=$1',[p.id])
 await rpc(db,'zimob_save_property',{company_id:ids.a,id:ids.pa,property:{title:'Preserva vínculo'},internal:{owner_person_id:p.id}})
 assert.equal((await db.query<{iptu_registration:string}>('SELECT iptu_registration FROM property_internal')).rows[0].iptu_registration,'INTERNO-123')
 }finally{await db.close()}
})

test('Cadastros: criação, suspensão, vínculos cruzados e auditoria protegida',async()=>{
 const db=await fixture();try{
 const remote=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pj','Empresa B',ARRAY['proprietario']) RETURNING id",[ids.b])).rows[0]
 await login(db,ids.owner)
 const created=await rpc(db,'zimob_save_property',{company_id:ids.a,property:{title:'Casa nova',price:1250.55,type:'casa',transaction:'aluguel',address:{street:'Rua Nova',number:'50'}},internal:{water_provider:'Água local'}})
 assert.ok(created.id)
 assert.equal((await db.query<{price:string}>('SELECT price FROM property WHERE id=$1',[created.id])).rows[0].price,'1250.55')
 await assert.rejects(rpc(db,'zimob_save_property',{company_id:ids.a,id:created.id,property:{title:'Não gravar'},internal:{owner_person_id:remote.id}}),/proprietário/)
 await assert.rejects(db.query('UPDATE registry_audit SET actor_id=$1',[ids.other]),/permission denied/)
 await assert.rejects(db.query("INSERT INTO person(company_id,kind,name,roles,birth_date) VALUES($1,'pf','Futuro',ARRAY['proprietario'],current_date+1)",[ids.a]),/nascimento/)
 await assert.rejects(db.query("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Papel inválido',ARRAY['superadmin'])",[ids.a]))
 await login(db,ids.other)
 assert.equal((await db.query('SELECT * FROM property_internal')).rows.length,0)
 await assert.rejects(rpc(db,'zimob_save_property',{company_id:ids.a,id:created.id,property:{title:'Outra empresa'}}),/encontrado/)
 await login(db,ids.master)
 await db.exec('RESET ROLE')
 await db.query("UPDATE company SET status='blocked' WHERE id=$1",[ids.a])
 await login(db,ids.owner)
 assert.equal((await db.query('SELECT * FROM person')).rows.length,0)
 assert.equal((await db.query('SELECT * FROM property_internal')).rows.length,0)
 await assert.rejects(db.query("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Bloqueado',ARRAY['locatario'])",[ids.a]))
 }finally{await db.close()}
})

test('Supabase: corretor não lê financeiro e owner enxerga apenas sua imobiliária',async()=>{
 const db=await fixture();try{
 await login(db,ids.broker)
 assert.equal((await db.query('SELECT * FROM revenue')).rows.length,0)
 await login(db,ids.owner)
 assert.deepEqual((await db.query('SELECT title FROM property')).rows.map((r:any)=>r.title),['Casa A'])
 }finally{await db.close()}
})
test('Supabase: bootstrap vincula convite confirmado e seleciona a imobiliária do Master',async()=>{
 const db=await fixture();try{
 await db.exec(`INSERT INTO company_user(company_id,email,role) VALUES('${ids.a}','invited@example.com','corretor'); INSERT INTO auth.users VALUES('00000000-0000-0000-0000-000000000009','invited@example.com',now());`)
 await login(db,'00000000-0000-0000-0000-000000000009')
 const invited=await rpc(db,'zimob_bootstrap',{})
 assert.equal(invited.company.id,ids.a)
 await login(db,ids.master)
 assert.equal((await rpc(db,'zimob_bootstrap',{companyId:ids.b})).company.id,ids.b)
 assert.equal((await rpc(db,'zimob_bootstrap',{})).company,null)
 }finally{await db.close()}
})
test('Supabase: cadastro cria empresa e owner atomicamente',async()=>{
 const db=await fixture();try{
 await login(db,ids.master)
 const created=await rpc(db,'zimob_create_company',{name:'Nova',slug:'nova',ownerEmail:'new@example.com'})
 assert.ok(created.id)
 assert.equal((await db.query('SELECT * FROM company_user WHERE company_id=$1',[created.id])).rows.length,1)
 await assert.rejects(rpc(db,'zimob_create_company',{name:'Duplicada',slug:'nova',ownerEmail:'new2@example.com'}))
 assert.equal((await db.query("SELECT * FROM company WHERE slug='nova'")).rows.length,1)
 }finally{await db.close()}
})
test('Supabase: catálogo anônimo omite dados privados e reserva duplicada não cria lead órfão',async()=>{
 const db=await fixture();try{
 await login(db,'','anon')
 await db.exec('RESET ROLE')
 await db.query("UPDATE property SET address=$1::jsonb, city='Fortaleza',neighborhood='Centro' WHERE id=$2",[JSON.stringify({street:'PRIVADO-123',number:'999',complement:'Fundos',zip:'60000-000',lat:-3.7,lng:-38.5}),ids.pa])
 await login(db,'','anon')
 const catalog=await rpc(db,'zimob_public_api',{action:'catalog',slug:'agency-a',id:ids.pa})
 assert.equal(catalog.properties.length,1)
 for(const property of [...catalog.properties,catalog.property,...(catalog.similar||[])].filter(Boolean)) {
   for(const key of ['address','street','number','complement','zip','zip_code','lat','lng']) assert.equal(property[key],undefined)
 }
 assert.equal(catalog.properties[0].city,'Fortaleza')
 assert.equal(catalog.properties[0].neighborhood,'Centro')
 assert.equal(JSON.stringify(catalog).includes('PRIVADO-123'),false)
 assert.equal(catalog.properties[0].owner_email,undefined)
 assert.equal(catalog.company.owner_email,undefined)
 const day=new Date(Date.now()+7*86400000);day.setUTCHours(12,0,0,0)
 const payload={action:'book',slug:'agency-a',id:ids.pa,name:'Cliente Teste',phone:'11999999999',scheduled_at:day.toISOString()}
 assert.ok((await rpc(db,'zimob_public_api',payload)).protocolo)
 await assert.rejects(rpc(db,'zimob_public_api',payload),/reservado/)
 await login(db,ids.owner)
 assert.equal((await db.query('SELECT * FROM lead')).rows.length,1)
 assert.equal((await db.query('SELECT * FROM visit')).rows.length,1)
 }finally{await db.close()}
})
test('Supabase: vínculos entre imobiliárias são rejeitados',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner)
 await assert.rejects(db.query("INSERT INTO lead(company_id,name,phone,interest_property_id) VALUES($1,'Lead','11999999999',$2)",[ids.a,ids.pb]),/imobiliária/)
 }finally{await db.close()}
})
test('Supabase: suspensão bloqueia tabelas privadas e vitrine',async()=>{
 const db=await fixture();try{
 await db.query("UPDATE company SET status='blocked' WHERE id=$1",[ids.a])
 await login(db,ids.owner)
 assert.equal((await db.query('SELECT * FROM property')).rows.length,0)
 await assert.rejects(db.query("INSERT INTO lead(company_id,name,phone) VALUES($1,'Lead','11999999999')",[ids.a]))
 await login(db,'','anon')
 await assert.rejects(rpc(db,'zimob_public_api',{action:'catalog',slug:'agency-a'}))
 }finally{await db.close()}
})
test('Supabase: storage permite imagem na própria imobiliária e rejeita outra',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner)
 await db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('property-photos',$1)",[ids.a+'/photo.jpg'])
 await assert.rejects(db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('property-photos',$1)",[ids.b+'/photo.jpg']))
 }finally{await db.close()}
})

test('Supabase: exclusão exige Master, conta desativada e confirmação após 10 segundos', async () => {
 const db=await fixture(); try {
  await login(db,ids.master)
  await assert.rejects(rpc(db,'zimob_delete_company',{companyId:ids.a}), /desativada/)
  await db.query("UPDATE company SET status='blocked' WHERE id=$1",[ids.a])
  await login(db,ids.owner)
  await assert.rejects(rpc(db,'zimob_delete_company',{companyId:ids.a}), /Master/)
  await login(db,ids.master)
  await assert.rejects(db.query('DELETE FROM company WHERE id=$1',[ids.a]), /permission denied/)
  const prepared=await rpc(db,'zimob_delete_company',{companyId:ids.a})
  assert.ok(prepared.token)
  await assert.rejects(rpc(db,'zimob_delete_company',{companyId:ids.a,token:prepared.token}), /10 segundos/)
  await db.exec('RESET ROLE')
  await db.query("UPDATE private.company_deletion_request SET requested_at=clock_timestamp()-interval '11 seconds' WHERE token=$1",[prepared.token])
  await login(db,ids.master)
  await db.query("UPDATE company SET status='active' WHERE id=$1",[ids.a])
  await assert.rejects(rpc(db,'zimob_delete_company',{companyId:ids.a,token:prepared.token}), /desativada/)
  await db.query("UPDATE company SET status='canceled' WHERE id=$1",[ids.a])
  assert.equal((await rpc(db,'zimob_delete_company',{companyId:ids.a,token:prepared.token})).ok,true)
  assert.equal((await db.query('SELECT * FROM company WHERE id=$1',[ids.a])).rows.length,0)
  assert.equal((await db.query('SELECT * FROM property WHERE company_id=$1',[ids.a])).rows.length,0)
  assert.equal((await db.query('SELECT * FROM revenue WHERE company_id=$1',[ids.a])).rows.length,0)
  assert.equal((await db.query('SELECT * FROM company WHERE id=$1',[ids.b])).rows.length,1)
  await assert.rejects(rpc(db,'zimob_delete_company',{companyId:ids.a,token:prepared.token}), /encontrada/)
 } finally { await db.close() }
})

test('Supabase: exclusão remove dependências e rejeita confirmação vencida ou substituída', async () => {
 const db=await fixture(); try {
  await login(db,ids.master)
  const lead=(await db.query<{id:string}>("INSERT INTO lead(company_id,name,phone) VALUES($1,'Cliente','11999999999') RETURNING id",[ids.a])).rows[0].id
  const proposal=(await db.query<{id:string}>("INSERT INTO proposal(company_id,lead_id,property_id,value) VALUES($1,$2,$3,100) RETURNING id",[ids.a,lead,ids.pa])).rows[0].id
  await db.query("INSERT INTO commission(company_id,corretor_id,property_id,proposal_id,value,date) SELECT $1,id,$2,$3,10,current_date FROM company_user WHERE user_id=$4",[ids.a,ids.pa,proposal,ids.broker])
  await db.query("UPDATE company SET status='canceled' WHERE id=$1",[ids.a])
  const old=await rpc(db,'zimob_delete_company',{companyId:ids.a})
  const fresh=await rpc(db,'zimob_delete_company',{companyId:ids.a})
  await assert.rejects(rpc(db,'zimob_delete_company',{companyId:ids.a,token:old.token}), /inválida/)
  await db.exec('RESET ROLE')
  await db.query("UPDATE private.company_deletion_request SET requested_at=clock_timestamp()-interval '6 minutes' WHERE token=$1",[fresh.token])
  await login(db,ids.master)
  await assert.rejects(rpc(db,'zimob_delete_company',{companyId:ids.a,token:fresh.token}), /expirada/)
  await db.exec('RESET ROLE')
  await db.query("UPDATE private.company_deletion_request SET requested_at=clock_timestamp()-interval '11 seconds' WHERE token=$1",[fresh.token])
  await login(db,ids.master)
  assert.equal((await rpc(db,'zimob_delete_company',{companyId:ids.a,token:fresh.token})).ok,true)
  assert.equal((await db.query('SELECT * FROM commission')).rows.length,0)
  assert.equal((await db.query('SELECT * FROM proposal')).rows.length,0)
  await db.exec('RESET ROLE')
  assert.equal((await db.query('SELECT * FROM auth.users')).rows.length,4)
 } finally { await db.close() }
})

test('Garantias: revisões preservadas, repetição, conflito e isolamento', async () => {
 const db=await fixture();try{
 await login(db,ids.owner);
 const person=async(name:string,role:string)=>(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf',$2,ARRAY[$3]) RETURNING id",[ids.a,name,role])).rows[0].id;
 const landlord=await person('Locador garantia','locador'),tenant=await person('Locatário garantia','locatario');
 const contract=(await db.query<{id:string}>("INSERT INTO rental_contract(company_id,code,property_id,landlord_id,tenant_id,start_date,end_date,rent,admin_rate,proration,due_day,due_month_offset) VALUES($1,'CT-GAR',$2,$3,$4,'2026-01-01','2026-12-31',1000,6,'actual_days',10,1) RETURNING id",[ids.a,ids.pa,landlord,tenant])).rows[0].id;
 const input={id:'70000000-0000-0000-0000-000000000001',contract_id:contract,expected:0,kind:'insurance',party_name:'Seguradora informada',reference:'AP-123',expires_on:'2026-12-31',amount:null,notes:'A conferir',reason:'Cadastro inicial'};
 const first=await rpc(db,'zimob_save_rental_guarantee',input);
 assert.equal(first.revision,1);assert.equal(first.created_by,ids.owner);
 await assert.rejects(rpc(db,'zimob_save_rental_guarantee',{...input,id:'70000000-0000-0000-0000-000000000005',expected:1,party_name:null}),/fiador|seguradora/);
 await assert.rejects(rpc(db,'zimob_save_rental_guarantee',{...input,id:'70000000-0000-0000-0000-000000000006',expected:1,reason:'  '}),/justificativa/);
 assert.equal((await rpc(db,'zimob_rental_preview',{contract_id:contract,month:'2026-03'})).tenant_total,1000);
 assert.equal((await rpc(db,'zimob_save_rental_guarantee',input)).id,first.id);
 await assert.rejects(rpc(db,'zimob_save_rental_guarantee',{...input,notes:'Outra versão'}),/Identificador/);
 const next={...input,id:'70000000-0000-0000-0000-000000000002',expected:1,reference:'AP-456',reason:'Apólice atualizada'};
 assert.equal((await rpc(db,'zimob_save_rental_guarantee',next)).revision,2);
 await assert.rejects(rpc(db,'zimob_save_rental_guarantee',{...next,id:'70000000-0000-0000-0000-000000000003',expected:1}),/atualizada/);
 assert.equal((await db.query<{reference:string}>("SELECT reference FROM rental_guarantee WHERE revision=1")).rows[0].reference,'AP-123');
 await assert.rejects(db.query("UPDATE rental_guarantee SET reference='Alterada'"));
 await assert.rejects(rpc(db,'zimob_save_rental_guarantee',{...next,id:'70000000-0000-0000-0000-000000000004',expected:2,kind:'deposit',amount:-1}),/valor|Valor/);
 await login(db,ids.other);assert.equal((await db.query('SELECT * FROM rental_guarantee')).rows.length,0);
 await assert.rejects(rpc(db,'zimob_save_rental_guarantee',{...next,expected:2}),/permissão/);
 await login(db,ids.broker);assert.equal((await db.query('SELECT * FROM rental_guarantee')).rows.length,0);
 await assert.rejects(rpc(db,'zimob_save_rental_guarantee',{...next,expected:2}),/permissão/);
 }finally{await db.close()}
});

test('Contratos sem garantia: ausência de cadastro, última revisão e isolamento',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner);
 const person=async(name:string,role:string)=>(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf',$2,ARRAY[$3]) RETURNING id",[ids.a,name,role])).rows[0].id;
 const landlord=await person('Locador sem garantia','locador'),tenant=await person('Locatário sem garantia','locatario');
 const contract=(await db.query<{id:string}>("INSERT INTO rental_contract(company_id,code,property_id,landlord_id,tenant_id,start_date,end_date,rent,admin_rate,proration,due_day,due_month_offset) VALUES($1,'CT-SEM-GARANTIA',$2,$3,$4,'2026-01-01','2026-12-31',1000,6,'actual_days',10,1) RETURNING id",[ids.a,ids.pa,landlord,tenant])).rows[0].id;
 assert.equal((await db.query('SELECT * FROM rental_guarantee_missing')).rows.length,0);
 await db.query("UPDATE rental_contract SET status='active' WHERE id=$1",[contract]);
 const missing=(await db.query<{contract_id:string;revision:number;landlord_name:string}>('SELECT * FROM rental_guarantee_missing')).rows[0];
 assert.equal(missing.contract_id,contract);assert.equal(missing.revision,0);assert.equal(missing.landlord_name,'Locador sem garantia');
 const input={id:'72000000-0000-0000-0000-000000000001',contract_id:contract,expected:0,kind:'insurance',party_name:'Seguradora',reason:'Apólice cadastrada'};
 await rpc(db,'zimob_save_rental_guarantee',input);
 assert.equal((await db.query('SELECT * FROM rental_guarantee_missing')).rows.length,0);
 await rpc(db,'zimob_save_rental_guarantee',{...input,id:'72000000-0000-0000-0000-000000000002',expected:1,kind:'none',reason:'Sem garantia confirmada'});
 assert.equal((await db.query<{revision:number}>('SELECT * FROM rental_guarantee_missing')).rows[0].revision,2);
 await login(db,ids.other);assert.equal((await db.query('SELECT * FROM rental_guarantee_missing')).rows.length,0);
 await login(db,ids.broker);assert.equal((await db.query('SELECT * FROM rental_guarantee_missing')).rows.length,0);
 await login(db,ids.owner);await db.query("UPDATE rental_contract SET status='ended',termination_date='2026-10-11' WHERE id=$1",[contract]);
 assert.equal((await db.query('SELECT * FROM rental_guarantee_missing')).rows.length,0);
 }finally{await db.close()}
});

test('Central de garantias: somente última revisão de contrato ativo e isolamento', async () => {
 const db=await fixture();try{
 await login(db,ids.owner);
 const person=async(name:string,role:string)=>(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf',$2,ARRAY[$3]) RETURNING id",[ids.a,name,role])).rows[0].id;
 const landlord=await person('Locador central','locador'),tenant=await person('Locatário central','locatario');
 const contract=(await db.query<{id:string}>("INSERT INTO rental_contract(company_id,code,property_id,landlord_id,tenant_id,start_date,end_date,rent,admin_rate,proration,due_day,due_month_offset) VALUES($1,'CT-GAR-CENTRAL',$2,$3,$4,'2026-01-01','2026-12-31',1000,6,'actual_days',10,1) RETURNING id",[ids.a,ids.pa,landlord,tenant])).rows[0].id;
 const input={id:'71000000-0000-0000-0000-000000000001',contract_id:contract,expected:0,kind:'insurance',party_name:'Seguradora',expires_on:'2026-01-01',reason:'Primeira apólice'};
 await rpc(db,'zimob_save_rental_guarantee',input);
 assert.equal((await db.query('SELECT * FROM rental_guarantee_current')).rows.length,0);
 await db.query("UPDATE rental_contract SET status='active' WHERE id=$1",[contract]);
 assert.equal((await db.query('SELECT * FROM rental_guarantee_current')).rows.length,1);
 await rpc(db,'zimob_save_rental_guarantee',{...input,id:'71000000-0000-0000-0000-000000000002',expected:1,expires_on:'2027-01-01',reason:'Apólice substituída'});
 assert.equal((await db.query("SELECT * FROM rental_guarantee_current WHERE expires_on<'2026-10-11'")).rows.length,0);
 const current=(await db.query<{revision:number,contract_code:string,landlord_name:string}>('SELECT * FROM rental_guarantee_current')).rows[0];
 assert.equal(current.revision,2);assert.equal(current.contract_code,'CT-GAR-CENTRAL');assert.equal(current.landlord_name,'Locador central');
 assert.equal((await db.query("SELECT * FROM rental_guarantee_current WHERE company_id=$1 AND contract_code=$2 AND kind=$3 AND expires_on BETWEEN $4 AND $5",[ids.a,'CT-GAR-CENTRAL','insurance','2026-12-02','2027-01-01'])).rows.length,1);
 assert.equal((await db.query("SELECT * FROM rental_guarantee_current WHERE contract_code=$1 AND kind=$2",['CT-GAR-CENTRAL','deposit'])).rows.length,0);
 assert.equal((await db.query("SELECT * FROM rental_guarantee_current WHERE contract_code=$1",['ct-gar-central'])).rows.length,0);
 assert.equal((await db.query("SELECT * FROM rental_guarantee_current WHERE contract_code=$1",['CT-GAR'])).rows.length,0);
 await rpc(db,'zimob_save_rental_guarantee',{...input,id:'71000000-0000-0000-0000-000000000003',expected:2,expires_on:null,reason:'Sem data confirmada'});
 assert.equal((await db.query('SELECT * FROM rental_guarantee_current WHERE expires_on IS NULL')).rows.length,1);
 await login(db,ids.other);assert.equal((await db.query('SELECT * FROM rental_guarantee_current')).rows.length,0);
 await login(db,ids.broker);assert.equal((await db.query('SELECT * FROM rental_guarantee_current')).rows.length,0);
 await login(db,ids.owner);
 await rpc(db,'zimob_save_rental_guarantee',{...input,id:'71000000-0000-0000-0000-000000000004',expected:3,kind:'none',reason:'Sem garantia informada'});
 assert.equal((await db.query('SELECT * FROM rental_guarantee_current')).rows.length,0);
 }finally{await db.close()}
});

test('Portal orçamentos: proposta imutável, decisão explícita, reenvio e isolamento',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner);
 const person=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles,email) VALUES($1,'pf','Locador orçamento',ARRAY['locador'],'other@example.com') RETURNING id",[ids.a])).rows[0].id;
 const tenant=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Locatário',ARRAY['locatario']) RETURNING id",[ids.a])).rows[0].id;
 const contract=(await db.query<{id:string}>("INSERT INTO rental_contract(company_id,code,property_id,landlord_id,tenant_id,start_date,end_date,rent,admin_rate,proration,due_day,due_month_offset) VALUES($1,'CT-ORCAMENTO',$2,$3,$4,'2026-01-01','2026-12-31',1000,6,'actual_days',10,1) RETURNING id",[ids.a,ids.pa,person,tenant])).rows[0].id;
 await db.query("UPDATE rental_contract SET status='active' WHERE id=$1",[contract]);
 await rpc(db,'zimob_owner_portal_access',{person_id:person,action:'grant',email:'other@example.com'});
 await login(db,ids.other);
 const occurrence='83000000-0000-0000-0000-000000000001';
 await rpc(db,'zimob_owner_request',{id:occurrence,contract_id:contract,title:'Torneira quebrada',description:'Trocar peça da cozinha',category:'hydraulic',priority:'normal'});
 const today=(await db.query<{day:string}>("select (now() at time zone 'America/Fortaleza')::date::text as day")).rows[0].day;
 const publish={action:'publish',mode:'staff',occurrence_id:occurrence,id:'84000000-0000-0000-0000-000000000001',title:'Troca da torneira',description:'Material e mão de obra inclusos',provider:'Prestador de teste',amount_cents:35001,valid_until:today,confirmed:true};
 await assert.rejects(rpc(db,'zimob_portal_quote',publish),/permissão/);
 await login(db,ids.broker);await assert.rejects(rpc(db,'zimob_portal_quote',{mode:'staff',occurrence_id:occurrence}),/permissão/);
 await login(db,ids.owner);
 await assert.rejects(rpc(db,'zimob_portal_quote',{...publish,confirmed:false}),/confirme/i);
 await assert.rejects(rpc(db,'zimob_portal_quote',{...publish,amount_cents:350.5}),/valor/i);
 await assert.rejects(rpc(db,'zimob_portal_quote',{...publish,valid_until:'2000-01-01'}),/validade/i);
 await rpc(db,'zimob_portal_quote',publish);await rpc(db,'zimob_portal_quote',publish);
 await assert.rejects(rpc(db,'zimob_portal_quote',{...publish,amount_cents:35002}),/reenvio/i);
 await assert.rejects(rpc(db,'zimob_portal_quote',{...publish,id:'84000000-0000-0000-0000-000000000002'}),/pendente/i);
 const quoteFile={action:'prepare',occurrence_id:occurrence,id:'85000000-0000-0000-0000-000000000001',title:'PDF privado da proposta',file_name:'proposta.pdf',mime_type:'application/pdf',file_size:123};
 const prepared=await rpc(db,'zimob_portal_attachment',quoteFile);
 const filesInput={mode:'staff',occurrence_id:occurrence,quote_id:publish.id};
 assert.equal((await rpc(db,'zimob_portal_quote_files',{...filesInput,action:'candidates'})).count,0);
 const bind={...filesInput,action:'bind',attachment_id:quoteFile.id,confirmed:true};
 await assert.rejects(rpc(db,'zimob_portal_quote_files',bind),/recebido/i);
 await db.query("INSERT INTO storage.objects(bucket_id,name,metadata) VALUES('rental-portal-files',$1,$2)",[prepared.object_path,JSON.stringify({size:123,mimetype:'application/pdf'})]);
 await rpc(db,'zimob_portal_attachment',{action:'confirm',occurrence_id:occurrence,id:quoteFile.id});
 assert.equal((await rpc(db,'zimob_portal_quote_files',{...filesInput,action:'candidates'})).count,1);
 await assert.rejects(rpc(db,'zimob_portal_quote_files',{...bind,confirmed:false}),/confirme/i);
 await rpc(db,'zimob_portal_quote_files',bind);await rpc(db,'zimob_portal_quote_files',bind);
 const previousFilesRevision=(await rpc(db,'zimob_portal_quote_files',filesInput)).files_revision;
 await assert.rejects(rpc(db,'zimob_portal_attachment',{action:'archive',occurrence_id:occurrence,id:quoteFile.id,archived:true}),/vinculado/i);
 assert.equal((await rpc(db,'zimob_portal_attachment',{occurrence_id:occurrence})).rows[0].can_manage,false);
 await rpc(db,'zimob_portal_quote_files',{...bind,action:'unbind'});await rpc(db,'zimob_portal_quote_files',{...bind,action:'unbind'});
 await rpc(db,'zimob_portal_attachment',{action:'archive',occurrence_id:occurrence,id:quoteFile.id,archived:true});
 await assert.rejects(rpc(db,'zimob_portal_quote_files',bind),/recebido/i);
 await rpc(db,'zimob_portal_attachment',{action:'archive',occurrence_id:occurrence,id:quoteFile.id,archived:false});
 await rpc(db,'zimob_portal_quote_files',bind);
 const currentFilesRevision=(await rpc(db,'zimob_portal_quote_files',filesInput)).files_revision;
 assert.notEqual(currentFilesRevision,previousFilesRevision);
 const decision={mode:'owner',action:'accept',occurrence_id:occurrence,id:publish.id,confirmed:true,reason:'Concordo com este serviço',files_revision:currentFilesRevision};
 await assert.rejects(rpc(db,'zimob_portal_quote',decision),/permissão/);
 await login(db,ids.other);
 let list=await rpc(db,'zimob_portal_quote',{occurrence_id:occurrence});assert.equal(list.count,1);assert.equal(list.rows[0].amount_cents,35001);assert.equal(list.rows[0].status,'pending');
 assert.equal(JSON.stringify(list).includes('actor_id'),false);
 assert.equal((await rpc(db,'zimob_portal_inbox',{mode:'owner'})).total_unread,4);
 const linked=await rpc(db,'zimob_portal_quote_files',{...filesInput,mode:'owner'});assert.equal(linked.count,1);assert.equal(linked.rows[0].id,quoteFile.id);assert.equal(linked.can_manage,false);
 assert.equal(JSON.stringify(linked).includes('actor_id'),false);
 await assert.rejects(rpc(db,'zimob_portal_quote_files',{...bind,mode:'owner'}),/permissão/);
 await assert.rejects(rpc(db,'zimob_portal_attachment_base',{occurrence_id:occurrence}),/permission/i);
 await assert.rejects(rpc(db,'zimob_portal_quote',{...decision,files_revision:previousFilesRevision}),/comprovantes/i);
 await assert.rejects(rpc(db,'zimob_portal_quote',{...decision,files_revision:undefined}),/comprovantes/i);
 await assert.rejects(rpc(db,'zimob_portal_quote_base',decision),/permission/i);
 await assert.rejects(rpc(db,'zimob_portal_quote',{...decision,confirmed:false}),/confirme/i);
 await rpc(db,'zimob_portal_quote',decision);await rpc(db,'zimob_portal_quote',decision);
 await assert.rejects(rpc(db,'zimob_portal_quote',{...decision,action:'decline',reason:'Outra decisão'}),/decidido/i);
 list=await rpc(db,'zimob_portal_quote',{occurrence_id:occurrence});assert.equal(list.rows[0].status,'accepted');assert.equal(list.rows[0].reason,decision.reason);
 await login(db,ids.owner);
 assert.equal((await db.query<{status:string}>('select status from rental_occurrence where id=$1',[occurrence])).rows[0].status,'open');
 assert.equal((await db.query('select * from rental_charge where contract_id=$1',[contract])).rows.length,0);
 assert.equal((await db.query('select * from rental_repair_credit where occurrence_id=$1',[occurrence])).rows.length,0);
 assert.equal((await rpc(db,'zimob_portal_conversation',{id:occurrence})).count,6);
 await assert.rejects(rpc(db,'zimob_portal_quote_files',{...bind,action:'unbind'}),/decidido/i);
 await assert.rejects(rpc(db,'zimob_portal_attachment',{action:'archive',occurrence_id:occurrence,id:quoteFile.id,archived:true}),/vinculado/i);
 await assert.rejects(db.query("update owner_portal_quote set amount_cents=1 where id=$1",[publish.id]),/permission/i);
 const second={...publish,id:'84000000-0000-0000-0000-000000000002',title:'Serviço adicional'};
 await rpc(db,'zimob_portal_quote',second);
 await assert.rejects(rpc(db,'zimob_portal_quote_files',{...bind,quote_id:second.id}),/outro/i);
 await rpc(db,'zimob_portal_quote',{mode:'staff',action:'withdraw',occurrence_id:occurrence,id:second.id,confirmed:true,reason:'Proposta substituída'});
 await login(db,ids.other);await assert.rejects(rpc(db,'zimob_portal_quote',{...decision,id:second.id,files_revision:undefined}),/decidido/i);
 await login(db,ids.owner);await rpc(db,'zimob_portal_quote',{...second,id:'84000000-0000-0000-0000-000000000003'});
 await login(db,ids.other);await rpc(db,'zimob_portal_quote',{...decision,id:'84000000-0000-0000-0000-000000000003',files_revision:undefined,action:'decline',reason:'Vou solicitar outro prestador'});
 assert.equal((await rpc(db,'zimob_portal_quote',{occurrence_id:occurrence})).rows[0].status,'declined');
 await login(db,ids.owner);await rpc(db,'zimob_portal_quote',{...second,id:'84000000-0000-0000-0000-000000000004'});
 await db.exec('reset role');await db.query("update owner_portal_quote set valid_until='2000-01-01' where id='84000000-0000-0000-0000-000000000004'");
 await login(db,ids.other);await assert.rejects(rpc(db,'zimob_portal_quote',{...decision,id:'84000000-0000-0000-0000-000000000004',files_revision:undefined}),/expirado/i);
 const conversation=await rpc(db,'zimob_portal_conversation',{id:occurrence});
 for(const privateDetail of [publish.title,publish.provider,publish.description,'350.01',decision.reason,'Vou solicitar outro prestador','Proposta substituída']) assert.equal(JSON.stringify(conversation).includes(privateDetail),false);
 await login(db,ids.master);await db.exec('reset role');
 const nextLandlord=(await db.query<{id:string}>("insert into person(company_id,kind,name,roles,email) values($1,'pf','Novo locador',ARRAY['locador'],'broker@example.com') returning id",[ids.a])).rows[0].id;
 // Simulate an administrative data migration; active contract terms cannot change through the product.
 await db.exec('alter table rental_contract disable trigger user');
 await db.query('update rental_contract set landlord_id=$1 where id=$2',[nextLandlord,contract]);
 await db.exec('alter table rental_contract enable trigger user');
 await login(db,ids.owner);await rpc(db,'zimob_owner_portal_access',{person_id:nextLandlord,action:'grant',email:'broker@example.com'});
 await login(db,ids.broker);
 assert.equal((await rpc(db,'zimob_portal_quote',{occurrence_id:occurrence})).count,0);
 assert.equal((await rpc(db,'zimob_portal_attachment',{occurrence_id:occurrence})).count,0);
 assert.equal((await db.query("select * from storage.objects where bucket_id='rental-portal-files' and name=$1",[prepared.object_path])).rows.length,0);
 await assert.rejects(rpc(db,'zimob_portal_quote_files',{...filesInput,mode:'owner'}),/permissão/);
 await assert.rejects(rpc(db,'zimob_portal_quote',{...decision,id:'84000000-0000-0000-0000-000000000004'}),/permissão/);
 assert.equal(JSON.stringify(await rpc(db,'zimob_portal_conversation',{id:occurrence})).includes(decision.reason),false);
 assert.equal(JSON.stringify(await rpc(db,'zimob_portal_inbox',{mode:'owner'})).includes(publish.title),false);
 await login(db,ids.owner);await rpc(db,'zimob_owner_portal_access',{person_id:person,action:'revoke'});
 await login(db,ids.other);await assert.rejects(rpc(db,'zimob_portal_quote',{occurrence_id:occurrence}),/permissão/);
 await login(db,ids.master);await db.exec('reset role');await db.query('delete from company where id=$1',[ids.a]);
 assert.equal((await db.query('select * from owner_portal_quote')).rows.length,0);
 assert.equal((await db.query('select * from owner_portal_quote_file')).rows.length,0);
 } finally {await db.close()}
});

test('Portal atendimentos: abertura, conversa explícita, reenvio e isolamento',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner);
 const person=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles,email) VALUES($1,'pf','Locador portal',ARRAY['locador'],'other@example.com') RETURNING id",[ids.a])).rows[0].id;
 const tenant=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Locatário',ARRAY['locatario']) RETURNING id",[ids.a])).rows[0].id;
 const contract=(await db.query<{id:string}>("INSERT INTO rental_contract(company_id,code,property_id,landlord_id,tenant_id,start_date,end_date,rent,admin_rate,proration,due_day,due_month_offset) VALUES($1,'CT-CONVERSA',$2,$3,$4,'2026-01-01','2026-12-31',1000,6,'actual_days',10,1) RETURNING id",[ids.a,ids.pa,person,tenant])).rows[0].id;
 await rpc(db,'zimob_owner_portal_access',{person_id:person,action:'grant',email:'other@example.com'});
 await login(db,ids.other);
 const request={id:'80000000-0000-0000-0000-000000000001',contract_id:contract,title:'Torneira com problema',description:'Vazando na cozinha',category:'hydraulic',priority:'normal',cost_party:'tenant',estimated_cost:999,status:'approved',company_id:ids.b};
 await assert.rejects(rpc(db,'zimob_owner_request',request),/ativo/);
 await login(db,ids.owner);await db.query("UPDATE rental_contract SET status='active' WHERE id=$1",[contract]);
 await login(db,ids.other);
 const opened=await rpc(db,'zimob_owner_request',request);assert.equal(opened.id,request.id);
 assert.equal((await rpc(db,'zimob_owner_request',request)).id,request.id);
 await assert.rejects(rpc(db,'zimob_owner_request',{...request,description:'Outro problema'}),/reenvio/);
 await assert.rejects(rpc(db,'zimob_owner_request',{...request,id:'80000000-0000-0000-0000-000000000002',description:' '}));
 let list=await rpc(db,'zimob_portal_conversation',{id:request.id});assert.equal(list.count,1);
 assert.deepEqual(Object.keys(list.rows[0]).sort(),['id','body','sender','created_at'].sort());
 assert.equal((await db.query('SELECT * FROM owner_portal_message WHERE company_id=$1',[ids.a])).rows.length,0);
 const fileInput={action:'prepare',occurrence_id:request.id,id:'82000000-0000-0000-0000-000000000001',title:'Foto da torneira',file_name:'torneira.jpeg',mime_type:'image/jpeg',file_size:123};
 const file=await rpc(db,'zimob_portal_attachment',fileInput);
 assert.equal(file.object_path,ids.a+'/'+fileInput.id+'/file');assert.equal(file.status,'pending');
 assert.equal((await rpc(db,'zimob_portal_attachment',fileInput)).id,file.id);
 await assert.rejects(rpc(db,'zimob_portal_attachment',{...fileInput,file_name:'outro.jpeg'}),/reenvio/);
 await assert.rejects(rpc(db,'zimob_portal_attachment',{...fileInput,id:'82000000-0000-0000-0000-000000000002',mime_type:'text/html'}));
 await assert.rejects(rpc(db,'zimob_portal_attachment',{...fileInput,id:'82000000-0000-0000-0000-000000000002',file_size:10485761}));
 await assert.rejects(rpc(db,'zimob_portal_attachment',{action:'confirm',occurrence_id:request.id,id:file.id}),/recebido/);
 await login(db,ids.broker);
 await assert.rejects(rpc(db,'zimob_portal_attachment',{occurrence_id:request.id}),/permissão/);
 await assert.rejects(db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('rental-portal-files',$1)",[file.object_path]),/row-level/);
 await login(db,ids.owner);
 assert.equal((await rpc(db,'zimob_portal_attachment',{occurrence_id:request.id})).count,0);
 await assert.rejects(db.query("INSERT INTO storage.objects(bucket_id,name) VALUES('rental-portal-files',$1)",[file.object_path]),/row-level/);
 await login(db,ids.other);
 await db.query("INSERT INTO storage.objects(bucket_id,name,metadata) VALUES('rental-portal-files',$1,$2)",[file.object_path,JSON.stringify({size:124,mimetype:'image/jpeg'})]);
 await assert.rejects(rpc(db,'zimob_portal_attachment',{action:'confirm',occurrence_id:request.id,id:file.id}),/metadados/);
 await db.exec('RESET ROLE');await db.query("UPDATE storage.objects SET metadata=$1 WHERE bucket_id='rental-portal-files' AND name=$2",[JSON.stringify({size:123,mimetype:'image/jpeg'}),file.object_path]);
 await login(db,ids.other);
 await rpc(db,'zimob_portal_attachment',{action:'confirm',occurrence_id:request.id,id:file.id});
 await rpc(db,'zimob_portal_attachment',{action:'confirm',occurrence_id:request.id,id:file.id});
 assert.equal((await rpc(db,'zimob_portal_attachment',{occurrence_id:request.id})).count,1);
 assert.equal((await db.query("UPDATE storage.objects SET name='replacement' WHERE name=$1 RETURNING name",[file.object_path])).rows.length,0);
 assert.equal((await db.query("SELECT * FROM storage.objects WHERE bucket_id='rental-portal-files' AND name=$1",[file.object_path])).rows.length,1);
 await rpc(db,'zimob_portal_attachment',{action:'archive',occurrence_id:request.id,id:file.id,archived:true});
 assert.equal((await db.query("SELECT * FROM storage.objects WHERE bucket_id='rental-portal-files' AND name=$1",[file.object_path])).rows.length,0);
 assert.equal((await rpc(db,'zimob_portal_attachment',{occurrence_id:request.id})).count,0);
 await rpc(db,'zimob_portal_attachment',{action:'archive',occurrence_id:request.id,id:file.id,archived:false});
 const message={action:'send',id:request.id,message_id:'81000000-0000-0000-0000-000000000001',body:'Posso receber o prestador amanhã',sender:'agency'};
 await rpc(db,'zimob_portal_conversation',message);await rpc(db,'zimob_portal_conversation',message);
 await assert.rejects(rpc(db,'zimob_portal_conversation',{...message,body:'Texto alterado'}),/reenvio/);
 await assert.rejects(rpc(db,'zimob_portal_conversation',{...message,message_id:'81000000-0000-0000-0000-000000000009',body:' '}),/mensagem/i);
 await login(db,ids.owner);
 const row=(await db.query<{status:string;approved_by:string|null;estimated_cost:number|null;requester:string;company_id:string}>('SELECT * FROM rental_occurrence WHERE id=$1',[request.id])).rows[0];
 assert.equal(row.company_id,ids.a);assert.equal(row.status,'open');assert.equal(row.approved_by,null);assert.equal(row.estimated_cost,null);assert.equal(row.requester,'landlord');
 assert.equal((await db.query('SELECT * FROM rental_occurrence_event WHERE occurrence_id=$1',[request.id])).rows.length,1);
 await rpc(db,'zimob_add_occurrence_message',{id:request.id,body:'LEGADO ROTULADO PROPRIETARIO',audience:'landlord'});
 await rpc(db,'zimob_portal_conversation',{...message,message_id:'81000000-0000-0000-0000-000000000002',body:'Recebemos sua solicitação'});
 const timeline=await rpc(db,'zimob_occurrence_timeline',{id:request.id});
 assert.ok(timeline.rows.some((r:any)=>r.body==='LEGADO ROTULADO PROPRIETARIO'&&r.visibility==='internal'));
 assert.ok(timeline.rows.some((r:any)=>r.body==='Recebemos sua solicitação'&&r.visibility==='shared'));
 await login(db,ids.broker);await assert.rejects(rpc(db,'zimob_portal_conversation',{id:request.id}),/permissão/);
 await login(db,ids.other);
 list=await rpc(db,'zimob_portal_conversation',{id:request.id});assert.equal(list.count,3);
 await assert.rejects(rpc(db,'zimob_occurrence_timeline',{id:request.id}),/permissão/);
 assert.equal(list.rows.filter((r:any)=>r.sender==='agency').length,1);assert.equal(JSON.stringify(list).includes('LEGADO'),false);
 let inbox=await rpc(db,'zimob_portal_inbox',{mode:'owner'});assert.equal(inbox.total_unread,1);assert.equal(inbox.count,1);
 assert.equal(inbox.rows[0].id,request.id);assert.equal(JSON.stringify(inbox).includes('Recebemos sua solicitação'),false);
 await rpc(db,'zimob_portal_read',{mode:'owner',id:request.id,message_id:inbox.rows[0].latest_message_id});
 assert.equal((await rpc(db,'zimob_portal_inbox',{mode:'owner'})).total_unread,0);
 await login(db,ids.owner);
 inbox=await rpc(db,'zimob_portal_inbox',{mode:'staff',company_id:ids.a});assert.equal(inbox.total_unread,2);
 await assert.rejects(rpc(db,'zimob_portal_inbox',{mode:'staff',company_id:ids.b}),/permissão/);
 await rpc(db,'zimob_portal_read',{mode:'staff',company_id:ids.a,id:request.id,message_id:inbox.rows[0].latest_message_id});
 assert.equal((await rpc(db,'zimob_portal_inbox',{mode:'staff',company_id:ids.a})).total_unread,0);
 await rpc(db,'zimob_portal_conversation',{...message,message_id:'81000000-0000-0000-0000-000000000004',body:'Novo retorno da equipe'});
 await login(db,ids.other);
 assert.equal((await rpc(db,'zimob_portal_inbox',{mode:'owner'})).total_unread,1);
 await rpc(db,'zimob_portal_read',{mode:'owner',id:request.id,message_id:'81000000-0000-0000-0000-000000000002'});
 assert.equal((await rpc(db,'zimob_portal_inbox',{mode:'owner'})).total_unread,1);
 await assert.rejects(rpc(db,'zimob_portal_read',{mode:'owner',id:request.id,message_id:message.message_id}),/mensagem/i);
 await login(db,ids.broker);await assert.rejects(rpc(db,'zimob_portal_inbox',{mode:'staff',company_id:ids.a}),/permissão/);
 await login(db,ids.other);
 const empty=await rpc(db,'zimob_portal_conversation',{id:request.id,page:1});assert.equal(empty.count,4);assert.equal(empty.rows.length,0);
 await assert.rejects(rpc(db,'zimob_portal_conversation',{id:'80000000-0000-0000-0000-000000000099'}),/permissão/);
 await login(db,ids.owner);await db.query("UPDATE rental_contract SET status='ended',termination_date='2026-10-11' WHERE id=$1",[contract]);
 await login(db,ids.other);assert.equal((await rpc(db,'zimob_portal_conversation',{id:request.id})).count,4);
 await assert.rejects(rpc(db,'zimob_owner_request',{...request,id:'80000000-0000-0000-0000-000000000002'}),/ativo/);
 await login(db,ids.owner);await rpc(db,'zimob_owner_portal_access',{person_id:person,action:'revoke'});
 await login(db,ids.other);await assert.rejects(rpc(db,'zimob_portal_conversation',{id:request.id}),/permissão/);
 assert.equal((await rpc(db,'zimob_portal_inbox',{mode:'owner'})).total_unread,0);
 await assert.rejects(rpc(db,'zimob_portal_read',{mode:'owner',id:request.id,message_id:'81000000-0000-0000-0000-000000000004'}),/permissão/);
 await assert.rejects(rpc(db,'zimob_portal_attachment',{occurrence_id:request.id}),/permissão/);
 assert.equal((await db.query("SELECT * FROM storage.objects WHERE bucket_id='rental-portal-files'")).rows.length,0);
 await assert.rejects(rpc(db,'zimob_portal_conversation',{...message,message_id:'81000000-0000-0000-0000-000000000003'}),/permissão/);
 await db.exec('RESET ROLE');
 assert.equal((await db.query<{allowed:boolean}>("SELECT has_function_privilege('anon','public.zimob_owner_request(jsonb)','EXECUTE') as allowed")).rows[0].allowed,false);
 await db.query('DELETE FROM company WHERE id=$1',[ids.a]);
 assert.equal((await db.query('SELECT * FROM owner_portal_message WHERE company_id=$1',[ids.a])).rows.length,0);
 assert.equal((await db.query('SELECT * FROM owner_portal_access WHERE company_id=$1',[ids.a])).rows.length,0);
 assert.equal((await db.query('SELECT * FROM company WHERE id=$1',[ids.b])).rows.length,1);
 }finally{await db.close()}
});

test('Portal do proprietário: liberação explícita, dados limitados, isolamento e revogação',async()=>{
 const db=await fixture();try{
 await login(db,ids.owner);
 const person=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles,email,notes) VALUES($1,'pf','Proprietário portal',ARRAY['proprietario','locador'],'other@example.com','NOTA PRIVADA') RETURNING id",[ids.a])).rows[0].id;
 const tenant=(await db.query<{id:string}>("INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Inquilino privado',ARRAY['locatario']) RETURNING id",[ids.a])).rows[0].id;
 await db.query('INSERT INTO property_internal(company_id,property_id,owner_person_id,notes) VALUES($1,$2,$3,$4)',[ids.a,ids.pa,person,'INTERNO']);
 const contract=(await db.query<{id:string}>("INSERT INTO rental_contract(company_id,code,property_id,landlord_id,tenant_id,start_date,end_date,rent,admin_rate,proration,due_day,due_month_offset,notes) VALUES($1,'CT-PORTAL',$2,$3,$4,'2026-01-01','2026-12-31',1000,6,'actual_days',10,1,'CONTRATO PRIVADO') RETURNING id",[ids.a,ids.pa,person,tenant])).rows[0].id;
 await login(db,ids.other);
 assert.equal((await rpc(db,'zimob_owner_portal',{})).has_access,false);
 await assert.rejects(rpc(db,'zimob_owner_portal_access',{person_id:person,action:'grant',email:'other@example.com'}),/permissão/);
 await login(db,ids.broker);
 await assert.rejects(rpc(db,'zimob_owner_portal_access',{person_id:person,action:'grant',email:'other@example.com'}),/permissão/);
 await login(db,ids.owner);
 await assert.rejects(rpc(db,'zimob_owner_portal_access',{person_id:person,action:'grant',email:'owner@example.com'}),/email/);
 await db.exec('RESET ROLE');await db.query('UPDATE auth.users SET email_confirmed_at=null WHERE id=$1',[ids.other]);
 await login(db,ids.owner);
 await assert.rejects(rpc(db,'zimob_owner_portal_access',{person_id:person,action:'grant',email:'other@example.com'}),/confirmar/);
 await db.exec('RESET ROLE');await db.query('UPDATE auth.users SET email_confirmed_at=now() WHERE id=$1',[ids.other]);
 await login(db,ids.owner);
 await rpc(db,'zimob_owner_portal_access',{person_id:person,action:'grant',email:'other@example.com'});
 await login(db,ids.other);
 const props=await rpc(db,'zimob_owner_portal',{company_id:ids.b,user_id:ids.owner});
 assert.equal(props.has_access,true);assert.equal(props.count,1);assert.equal(props.rows[0].id,ids.pa);
 assert.equal((await rpc(db,'zimob_owner_portal',{kind:'contracts'})).count,0);
 assert.equal(JSON.stringify(props).includes('private@example.com'),false);
 assert.equal((await db.query('SELECT * FROM owner_portal_access WHERE company_id=$1',[ids.a])).rows.length,0);
 await assert.rejects(db.query('UPDATE owner_portal_access SET enabled=true WHERE person_id=$1',[person]),/permission/);
 await login(db,ids.owner);
 await db.query("UPDATE rental_contract SET status='active' WHERE id=$1",[contract]);
 const occurrence=await rpc(db,'zimob_save_occurrence',{contract_id:contract,title:'Torneira vazando',description:'DESCRICAO INTERNA',category:'hydraulic',priority:'high',responsible:'ATENDENTE INTERNO',requester:'tenant'});
 await rpc(db,'zimob_add_occurrence_message',{id:occurrence.id,body:'MENSAGEM INTERNA',audience:'internal'});
 await login(db,ids.other);
 const contracts=await rpc(db,'zimob_owner_portal',{kind:'contracts'});assert.equal(contracts.count,1);assert.equal(contracts.rows[0].rent,1000);
 const occurrences=await rpc(db,'zimob_owner_portal',{kind:'occurrences'});assert.equal(occurrences.count,1);
 assert.deepEqual(Object.keys(occurrences.rows[0]).sort(),['id','company','title','code','status','priority','category','due_date'].sort());
 assert.equal(JSON.stringify(contracts).includes(tenant),false);assert.equal(JSON.stringify(contracts).includes('CONTRATO PRIVADO'),false);
 assert.equal((await db.query('SELECT * FROM rental_occurrence WHERE id=$1',[occurrence.id])).rows.length,0);
 assert.equal((await db.query('SELECT * FROM rental_occurrence_event WHERE occurrence_id=$1',[occurrence.id])).rows.length,0);
 const page=await rpc(db,'zimob_owner_portal',{kind:'occurrences',page:1});assert.equal(page.count,1);assert.equal(page.rows.length,0);
 await assert.rejects(rpc(db,'zimob_owner_portal',{page:-1}),/inválida/);
 assert.equal((await rpc(db,'zimob_owner_portal',{kind:'occurrences',search:'  TORNEIRA  '})).count,1);
 assert.equal((await rpc(db,'zimob_owner_portal',{kind:'occurrences',search:'DESCRICAO INTERNA'})).count,0);
 assert.equal((await rpc(db,'zimob_owner_portal',{kind:'contracts',search:'ct-portal'})).count,1);
 assert.equal((await rpc(db,'zimob_owner_portal',{kind:'occurrences',filter:'open'})).count,1);
 assert.equal((await rpc(db,'zimob_owner_portal',{kind:'occurrences',filter:'completed'})).count,0);
 assert.equal((await rpc(db,'zimob_owner_portal',{kind:'occurrences',filter:'overdue'})).count,0);
 await assert.rejects(rpc(db,'zimob_owner_portal',{search:'a'.repeat(121)}),/inválida/);
 await assert.rejects(rpc(db,'zimob_owner_portal',{kind:'occurrences',filter:'invalid'}),/inválida/);
 await assert.rejects(rpc(db,'zimob_owner_portal',{kind:'contracts',filter:'open'}),/inválida/);
 await login(db,ids.owner);
 const currentOccurrence=(await db.query<{updated_at:string}>('SELECT updated_at FROM rental_occurrence WHERE id=$1',[occurrence.id])).rows[0];
 await rpc(db,'zimob_save_occurrence',{id:occurrence.id,expected:currentOccurrence.updated_at,due_date:'2000-01-01'});
 for(let i=0;i<21;i++) await rpc(db,'zimob_save_occurrence',{contract_id:contract,title:i===20?'Especial % fora da página':'Outra ocorrência '+i,description:'Privada',category:'other',priority:'normal',responsible:'Equipe',requester:'landlord'});
 await login(db,ids.other);
 const searchPage=await rpc(db,'zimob_owner_portal',{kind:'occurrences',search:'%'});assert.equal(searchPage.count,1);assert.equal(searchPage.rows[0].title,'Especial % fora da página');
 assert.equal((await rpc(db,'zimob_owner_portal',{kind:'occurrences',filter:'overdue'})).count,1);
 assert.equal((await rpc(db,'zimob_owner_portal',{kind:'occurrences',filter:'overdue',search:'Especial'})).count,0);
 assert.equal((await rpc(db,'zimob_owner_portal',{kind:'occurrences',page:1})).rows.length,2);
 await login(db,ids.owner);
 await rpc(db,'zimob_owner_portal_access',{person_id:person,action:'revoke'});
 await login(db,ids.other);assert.equal((await rpc(db,'zimob_owner_portal',{})).has_access,false);
 await login(db,ids.owner);
 await rpc(db,'zimob_owner_portal_access',{person_id:person,action:'grant',email:'other@example.com'});
 await db.query('UPDATE person SET archived=true WHERE id=$1',[person]);
 await login(db,ids.other);assert.equal((await rpc(db,'zimob_owner_portal',{})).has_access,false);
 await db.exec('RESET ROLE');
 const permission=await db.query<{allowed:boolean}>("SELECT has_function_privilege('anon','public.zimob_owner_portal(jsonb)','EXECUTE') as allowed");assert.equal(permission.rows[0].allowed,false);
 }finally{await db.close()}
});
