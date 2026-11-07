import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const company = '10000000-0000-0000-0000-000000000001';
const staff = '20000000-0000-0000-0000-000000000001';
const id = (n: number) => `30000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
test('Growth counts complete scoped results, isolates conversations, and excludes automatic assignment from treatment', async () => {
 const db = new PGlite();
 try {
  await db.exec(`
   create role anon; create role authenticated; create schema auth; create schema private;
   create function auth.uid() returns uuid language sql as $$select '${staff}'::uuid$$;
   create function private.is_super_admin() returns boolean language sql as $$select false$$;
   create function private.has_company_role(uuid,text[]) returns boolean language sql as $$select $1='${company}'::uuid and current_setting('test.role',true)='owner'$$;
   select set_config('test.role','owner',false);
   create table lead(status text constraint lead_status_check check(status in ('novo','fechado','perdido')));
   create table company_user(company_id uuid,user_id uuid,role text);
   create table user_roles(user_id uuid,role text);
   create table rental_occurrence(id uuid,company_id uuid,title text,status text,created_at timestamptz default now(),updated_at timestamptz default now());
   create table rental_occurrence_event(company_id uuid,occurrence_id uuid,actor_id uuid,kind text,changes jsonb default '{}');
   create table rental_occurrence_task(company_id uuid,occurrence_id uuid,completed_by uuid,done boolean);
   create table owner_portal_message(company_id uuid,occurrence_id uuid,sender text,created_at timestamptz);
   create table tenant_portal_message(company_id uuid,occurrence_id uuid,sender text,created_at timestamptz);
   insert into company_user values('${company}','${staff}','owner');
   insert into rental_occurrence select ('30000000-0000-0000-0000-'||lpad(n::text,12,'0'))::uuid,'${company}','Ocorrência '||n,'open',now(),now() from generate_series(1,26) n;
   insert into rental_occurrence values('${id(99)}','10000000-0000-0000-0000-000000000099','Outra empresa','open',now(),now());
   insert into rental_occurrence_event values('${company}','${id(1)}','${staff}','created','{}'),('${company}','${id(1)}','${staff}','updated','{"before":{"responsible":"A"},"after":{"responsible":"B"}}');
   insert into owner_portal_message values('${company}','${id(2)}','landlord',now()-interval '2 hours');
   insert into tenant_portal_message values('${company}','${id(2)}','agency',now()-interval '1 hour');
   insert into owner_portal_message values('${company}','${id(3)}','landlord',now()-interval '2 hours'),('${company}','${id(3)}','agency',now()-interval '1 hour');
   insert into rental_occurrence_event values('${company}','${id(4)}','${staff}','message','{}');
   insert into rental_occurrence_task values('${company}','${id(5)}','${staff}',true);
   insert into rental_occurrence_event values('${company}','${id(6)}','${staff}','message','{"checklist_after":{"done":false}}');
  `);
  const migration = readFileSync('supabase/migrations/20261106142856_pipeline_and_growth_occurrences.sql','utf8');
  // A missing RPC must fail as a behavior assertion before the migration is implemented.
  await db.exec(migration);
  const call = async (kind: string, page=0, cid=company) => (await db.query<{result:any}>(
   'select zimob_growth_occurrences($1::jsonb) result', [JSON.stringify({company_id:cid,kind,page})])).rows[0].result;
  assert.equal((await db.query("select count(*)::int n from pg_proc where proname='zimob_growth_occurrences'")).rows[0].n,1);
  const unanswered = await call('unanswered');
  assert.equal(unanswered.count,1);
  assert.equal(unanswered.rows[0].id,id(2));
  assert.equal(unanswered.rows[0].body,undefined);
  const untreated = await call('untreated');
  assert.equal(untreated.count,22);
  assert.equal(untreated.rows.length,20);
  assert.equal((await call('untreated',1)).rows.length,2);
  assert.ok(untreated.rows.some((r:any)=>r.id===id(1)));
  assert.ok(untreated.rows.some((r:any)=>r.id===id(6)));
  await db.exec('delete from company_user');
  assert.equal((await call('untreated')).count,22, 'historic staff actions remain treatments after team removal');
  await assert.rejects(call('untreated',0,'10000000-0000-0000-0000-000000000099'),/permissão/);
  await db.exec("select set_config('test.role','corretor',false)");
  await assert.rejects(call('untreated'),/permissão/);
  await db.exec("insert into lead values('contrato'),('visita_realizada'),('fechado'),('perdido')");
 } finally { await db.close(); }
});
