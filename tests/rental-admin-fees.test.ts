import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const ids = {
  master: "00000000-0000-0000-0000-000000000001",
  owner: "00000000-0000-0000-0000-000000000002",
  broker: "00000000-0000-0000-0000-000000000003",
  other: "00000000-0000-0000-0000-000000000004",
  a: "10000000-0000-0000-0000-000000000001",
  b: "10000000-0000-0000-0000-000000000002",
  pa: "20000000-0000-0000-0000-000000000001",
  pb: "20000000-0000-0000-0000-000000000002",
};
async function fixture() {
  const db = new PGlite();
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
 `);
  const paths = existsSync("supabase/migrations")
    ? readdirSync("supabase/migrations")
        .filter((n) => n.endsWith(".sql"))
        .sort()
        .map((n) => "supabase/migrations/" + n)
    : ["scripts/native/supabase-database.sql"];
  for (const path of paths) {
    if (path.endsWith("202610090004_people_properties.sql"))
      await db.exec(
        "ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon,authenticated;",
      );
    try {
      await db.exec(
        readFileSync(path, "utf8").replace(/create extension if not exists pgcrypto;/gi, ""),
      );
    } catch (e: any) {
      throw new Error(
        `${path}: ${e.message} (posição ${e.position ?? e.internalPosition ?? "?"})`,
        { cause: e },
      );
    }
  }
  await db.exec(`
 INSERT INTO auth.users VALUES('${ids.master}','contato@zivello.com.br',now()),('${ids.owner}','owner@example.com',now()),('${ids.broker}','broker@example.com',now()),('${ids.other}','other@example.com',now());
 SELECT set_config('request.jwt.claim.sub','${ids.master}',false);
 SELECT set_config('request.jwt.claims','{"email":"contato@zivello.com.br"}',false);
 INSERT INTO company(id,name,slug,owner_email,status) VALUES('${ids.a}','A','agency-a','owner@example.com','active'),('${ids.b}','B','agency-b','other@example.com','active');
 INSERT INTO company_user(company_id,email,user_id,role) VALUES('${ids.a}','owner@example.com','${ids.owner}','owner'),('${ids.a}','broker@example.com','${ids.broker}','corretor'),('${ids.b}','other@example.com','${ids.other}','owner');
 INSERT INTO property(id,company_id,title,price,owner_email) VALUES('${ids.pa}','${ids.a}','Casa A',100,'private@example.com'),('${ids.pb}','${ids.b}','Casa B',200,'private-b@example.com');
 INSERT INTO revenue(company_id,amount,description,date) VALUES('${ids.a}',100,'Receita',current_date);
 `);
  return db;
}
async function login(db: PGlite, id: string, role = "authenticated") {
  await db.exec("RESET ROLE");
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [id]);
  await db.query("SELECT set_config('request.jwt.claims',$1,false)", [
    JSON.stringify({
      sub: id,
      email:
        id === ids.master
          ? "contato@zivello.com.br"
          : id === ids.owner
            ? "owner@example.com"
            : "broker@example.com",
    }),
  ]);
  await db.exec("SET ROLE " + role);
}
async function rpc(db: PGlite, name: string, args: object) {
  return (
    await db.query<{ result: any }>(`SELECT public.${name}($1::jsonb) AS result`, [
      JSON.stringify(args),
    ])
  ).rows[0].result;
}

test("Administração fixa preserva cálculo por competência, histórico e proteções contratuais", async () => {
  const db = await fixture();
  try {
    const check = (
      await db.query<{ definition: string }>(
        "SELECT pg_get_constraintdef(oid) definition FROM pg_constraint WHERE conrelid='public.rental_contract'::regclass AND conname='rental_contract_check2'",
      )
    ).rows[0]?.definition;
    assert.ok(check);
    assert.equal(check, "CHECK ((landlord_id <> tenant_id))");
    await login(db, ids.owner);
    const landlord = (
      await db.query<{ id: string }>(
        "INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Locador fixo',ARRAY['locador']) RETURNING id",
        [ids.a],
      )
    ).rows[0].id;
    const tenant = (
      await db.query<{ id: string }>(
        "INSERT INTO person(company_id,kind,name,roles) VALUES($1,'pf','Locatário fixo',ARRAY['locatario']) RETURNING id",
        [ids.a],
      )
    ).rows[0].id;
    const contract = (
      await db.query<{ id: string }>(
        "INSERT INTO rental_contract(company_id,code,property_id,landlord_id,tenant_id,start_date,end_date,rent,admin_rate,admin_fee_type,admin_fixed_amount,proration,due_day,due_month_offset) VALUES($1,'CT-FIXO',$2,$3,$4,'2026-01-16','2026-12-15',3100,0,'fixed',300,'actual_days',10,1) RETURNING id",
        [ids.a, ids.pa, landlord, tenant],
      )
    ).rows[0].id;
    const preview = (month: string) =>
      rpc(db, "zimob_rental_preview", { contract_id: contract, month });
    assert.equal((await preview("2026-01")).rent, 1600);
    assert.equal((await preview("2026-01")).admin_fee, 300);
    assert.equal((await preview("2026-01")).owner_total, 1300);
    assert.equal((await preview("2026-01")).agency_total, 300);
    assert.equal((await preview("2025-12")).admin_fee, 0);
    await assert.rejects(
      db.query("UPDATE rental_contract SET admin_rate=1 WHERE id=$1", [contract]),
      /admin_fee/i,
    );
    await db.query("UPDATE rental_contract SET admin_fixed_prorate=true WHERE id=$1", [contract]);
    assert.equal((await preview("2026-01")).admin_fee, 154.84);
    assert.equal((await preview("2026-12")).admin_fee, 145.16);
    assert.equal((await preview("2027-01")).admin_fee, 0);
    await db.query("UPDATE rental_contract SET proration='full_month' WHERE id=$1", [contract]);
    assert.equal((await preview("2026-01")).rent, 3100);
    assert.equal((await preview("2026-01")).admin_fee, 154.84);
    await db.query("UPDATE rental_contract SET proration='actual_days' WHERE id=$1", [contract]);
    await db.query(
      "UPDATE rental_contract SET waive_first_admin=true,letting_rate=10 WHERE id=$1",
      [contract],
    );
    assert.equal((await preview("2026-01")).admin_fee, 0);
    assert.equal((await preview("2026-01")).agency_total, 160);
    await db.query(
      "UPDATE rental_contract SET waive_first_admin=false,status='active' WHERE id=$1",
      [contract],
    );
    await assert.rejects(
      db.query("UPDATE rental_contract SET admin_fixed_amount=100 WHERE id=$1", [contract]),
      /imutáveis/,
    );
    await assert.rejects(
      db.query("UPDATE rental_contract SET status='ended' WHERE id=$1", [contract]),
      /rental_contract_check/,
    );
    const request = {
      contract_id: contract,
      request_id: crypto.randomUUID(),
      expected_revision: 0,
      kind: "amendment",
      effective_month: "2026-02",
      rent: 3200,
      admin_rate: 0,
      admin_fee_type: "fixed",
      admin_fixed_amount: 250,
      admin_fixed_prorate: false,
      due_day: 10,
      due_month_offset: 1,
      reason: "Taxa fixa acordada pelas partes",
    };
    const revised = await rpc(db, "zimob_amend_rental", request);
    assert.equal(revised.previous_terms.admin_fee_type, "fixed");
    assert.equal(revised.previous_terms.admin_fixed_amount, 300);
    assert.equal(revised.previous_terms.admin_fixed_prorate, true);
    assert.equal((await rpc(db, "zimob_amend_rental", request)).id, revised.id);
    await assert.rejects(
      rpc(db, "zimob_amend_rental", { ...request, admin_fixed_amount: 251 }),
      /reutilizado/,
    );
    assert.equal((await preview("2026-01")).admin_fee, 154.84);
    assert.equal((await preview("2026-02")).admin_fee, 250);
    assert.equal(
      (await rpc(db, "zimob_rental_review", { contract_id: contract, month: "2026-02" })).contract
        .admin_fixed_amount,
      250,
    );
    const next = {
      ...request,
      request_id: crypto.randomUUID(),
      expected_revision: 1,
      effective_month: "2026-03",
      kind: "adjustment",
      rent: 3300,
    };
    await assert.rejects(
      rpc(db, "zimob_amend_rental", { ...next, admin_fixed_amount: 260 }),
      /apenas o aluguel/,
    );
    await assert.rejects(
      rpc(db, "zimob_amend_rental", { ...next, kind: "amendment", admin_rate: 1 }),
      /administração|admin_fee/i,
    );
    await rpc(db, "zimob_amend_rental", next);
    assert.equal((await preview("2026-03")).admin_fee, 250);
    const review = await rpc(db, "zimob_rental_review", {
      contract_id: contract,
      month: "2026-03",
    });
    await rpc(db, "zimob_close_rental", {
      contract_id: contract,
      month: "2026-03",
      expected: review,
    });
    await assert.rejects(
      rpc(db, "zimob_amend_rental", {
        ...next,
        request_id: crypto.randomUUID(),
        expected_revision: 2,
        rent: 3400,
      }),
      /fechamento aprovado/,
    );
    await rpc(db, "zimob_amend_rental", {
      ...next,
      request_id: crypto.randomUUID(),
      expected_revision: 2,
      effective_month: "2026-04",
      kind: "amendment",
      admin_fee_type: "percentage",
      admin_rate: 10,
      admin_fixed_amount: 0,
      admin_fixed_prorate: false,
    });
    assert.equal((await preview("2026-04")).admin_fee, 330);
    assert.equal((await preview("2026-02")).admin_fee, 250);
    await assert.rejects(
      rpc(db, "zimob_amend_rental", {
        ...next,
        request_id: crypto.randomUUID(),
        expected_revision: 3,
        effective_month: "2026-05",
        kind: "amendment",
        admin_fee_type: "percentage",
        admin_rate: 10,
        admin_fixed_amount: 25,
      }),
      /administração|admin_fee/i,
    );
    await login(db, ids.broker);
    await assert.rejects(
      rpc(db, "zimob_amend_rental", {
        ...next,
        request_id: crypto.randomUUID(),
        expected_revision: 3,
        effective_month: "2026-05",
      }),
      /permissão/,
    );
  } finally {
    await db.close();
  }
});
