import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const cid='10000000-0000-0000-0000-000000000001';
test('registry RPC and fallback generate padded type prefixes, skip manual codes and preserve historical codes',async()=>{
 const db=new PGlite();try{
  await db.exec(`create role anon;create role authenticated;create schema auth;create schema private;create schema storage;
   create function auth.uid() returns uuid language sql as $$select '${cid}'::uuid$$;
   create function private.is_super_admin() returns boolean language sql as $$select false$$;
   create function private.has_company_role(uuid,text[]) returns boolean language sql as $$select $1='${cid}'::uuid and current_setting('test.role',true)=any($2)$$;
   select set_config('test.role','owner',false);
   create sequence private.registry_code_seq;
   create table property(company_id uuid,code text,type text constraint property_type_check check(type in ('apartamento','casa','comercial','terreno','rural')));
   create table rental_contract(company_id uuid,code text);
   create function private.assign_registry_code() returns trigger language plpgsql as $$begin return new; end$$;
   create trigger assign_registry_code before insert on property for each row execute function private.assign_registry_code();
   create trigger assign_registry_code before insert on rental_contract for each row execute function private.assign_registry_code();
   create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
   insert into property values('${cid}','AP 001','apartamento'),('${cid}','ANTIGO-17','casa');
   alter table property add column id uuid default gen_random_uuid();
  `);
  await db.exec(readFileSync('supabase/migrations/20261106143622_registry_code_rpc_property_media.sql','utf8'));
  assert.equal((await db.query("select count(*)::int n from pg_proc where proname='zimob_next_registry_code'")).rows[0].n,1);
  const code=async(kind='property',type='apartamento',company=cid)=>(await db.query<{code:string}>('select zimob_next_registry_code($1::jsonb) code',[JSON.stringify({company_id:company,kind,property_type:type})])).rows[0].code;
  assert.equal(await code(),'AP 002');
  await assert.rejects(db.exec(`insert into property(company_id,code,type) values('${cid}','AP 001','apartamento')`),/Código já/);
  await db.exec("update property set code=' antigo-17 ' where code='ANTIGO-17';update property set code='ANTIGO-17' where code=' antigo-17 '");
  for(const [type,prefix] of Object.entries({casa:'CA',sala:'SA',salao:'SO',terreno:'TE',comercial:'CO',rural:'RU'}))assert.match(await code('property',type),new RegExp(`^${prefix} \\d{3,}$`));
  assert.match(await code('contract'),/^CT \d{3,}$/);
  await db.exec("select setval('private.registry_code_seq',999)");
  assert.equal(await code(),'AP 1000');
  await db.exec(`insert into property(company_id,code,type) values('${cid}',null,'sala');update property set type='salao' where code='ANTIGO-17';`);
  assert.equal((await db.query("select code from property where type='salao'")).rows[0].code,'ANTIGO-17');
  assert.match(String((await db.query("select code from property where type='sala'")).rows[0].code),/^SA \d{3,}$/);
  await assert.rejects(code('property','invalid'),/Tipo/);
  await assert.rejects(code('property','casa','10000000-0000-0000-0000-000000000002'),/permissão/);
  await db.exec("select set_config('test.role','corretor',false)");
  assert.match(await code(),/^AP /);
  await assert.rejects(code('contract'),/permissão/);
  await db.exec("select set_config('test.role','financeiro',false)");
  await assert.rejects(code(),/permissão/);
  assert.match(await code('contract'),/^CT /);
  const bucket=(await db.query<{file_size_limit:number;allowed_mime_types:string[]}>("select * from storage.buckets where id='property-photos'")).rows[0];
  assert.equal(Number(bucket.file_size_limit),15*1024*1024);
  assert.deepEqual(bucket.allowed_mime_types,['image/jpeg','image/png','image/webp','image/gif']);
 }finally{await db.close();}
});
