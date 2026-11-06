create table public.registry_import_batch (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.company(id) on delete cascade,
 request_id uuid not null,
 entity text not null check(entity in ('people','properties','contracts')),
 source text not null check(length(source) between 2 and 80),
 rows jsonb not null check(jsonb_typeof(rows)='array' and jsonb_array_length(rows) between 1 and 100),
 report jsonb not null default '{}',
 status text not null default 'preview' check(status in ('preview','committed')),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 committed_at timestamptz,
 unique(company_id,request_id)
);
create table public.registry_import_reference (
 company_id uuid not null references public.company(id) on delete cascade,
 entity text not null check(entity in ('people','properties','contracts')),
 source text not null,
 legacy_id text not null check(length(legacy_id) between 1 and 120),
 record_id uuid not null,
 payload jsonb not null,
 created_at timestamptz not null default now(),
 primary key(company_id,entity,source,legacy_id)
);
create index import_batch_company on public.registry_import_batch(company_id,created_at desc);
do $$ declare t text; begin
 foreach t in array array['registry_import_batch','registry_import_reference'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
  execute format('create policy import_read on public.%I for select to authenticated using(private.is_super_admin() or private.has_company_role(company_id,array[''owner'',''admin'']))',t);
 end loop;
end $$;

create function private.apply_registry_import(cid uuid,entity_type text,origin text,items jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare item jsonb; data jsonb; legacy text; old public.registry_import_reference; target uuid; owner_id uuid; landlord uuid; tenant uuid; matches integer; normalized text;
 result jsonb:='[]'; made integer:=0; skipped integer:=0; failed integer:=0; seen text[]:='{}'; n integer:=0; p public.person;
begin
 for item in select value from jsonb_array_elements(items) loop
  n:=n+1;legacy:=trim(item->>'legacy_id');data:=item->'data';target:=null;
  begin
   if legacy is null or length(legacy) not between 1 and 120 or jsonb_typeof(data) is distinct from 'object' then raise exception 'Código de origem ou dados inválidos'; end if;
   if legacy=any(seen) then raise exception 'Código de origem repetido no lote'; end if;
   seen:=array_append(seen,legacy);
   select * into old from public.registry_import_reference where company_id=cid and entity=entity_type and source=origin and legacy_id=legacy;
   if old.record_id is not null then
    if old.payload is distinct from data then raise exception 'Referência já importada com outros dados; nenhum cadastro será sobrescrito'; end if;
    if (entity_type='people' and not exists(select 1 from public.person where company_id=cid and id=old.record_id)) or (entity_type='properties' and not exists(select 1 from public.property where company_id=cid and id=old.record_id)) or (entity_type='contracts' and not exists(select 1 from public.rental_contract where company_id=cid and id=old.record_id)) then raise exception 'A referência de origem perdeu seu cadastro; confira o histórico'; end if;
    skipped:=skipped+1;
    result:=result||jsonb_build_array(jsonb_build_object('row',n,'legacy_id',legacy,'status','skipped','message','Referência já importada, sem alteração'));
    continue;
   end if;
   if entity_type='people' then
    p:=jsonb_populate_record(null::public.person,data);
    insert into public.person(company_id,kind,name,document,roles,email,phone,rg,birth_date,nationality,marital_status,profession,representative,notes)
    values(cid,p.kind,p.name,p.document,p.roles,p.email,p.phone,p.rg,p.birth_date,p.nationality,p.marital_status,p.profession,p.representative,p.notes) returning id into target;
   elsif entity_type='properties' then
    owner_id:=null;
    normalized:=nullif(regexp_replace(upper(coalesce(data->>'owner_document','')),'[. /-]','','g'),'');
    if normalized is not null then
     select id into owner_id from public.person where company_id=cid and document=normalized and not archived and 'proprietario'=any(roles);
     if owner_id is null then raise exception 'Proprietário não encontrado pelo CPF/CNPJ; cadastre ou importe a pessoa primeiro'; end if;
    end if;
    if jsonb_typeof(data->'property') is distinct from 'object' then raise exception 'Dados do imóvel inválidos'; end if;
    target:=(public.zimob_save_property(jsonb_build_object('company_id',cid,'property',(data->'property')||jsonb_build_object('status','inativo','code',nullif(trim(data->>'code'),'')),'internal',jsonb_build_object('owner_person_id',owner_id)))->>'id')::uuid;
   else
    select count(*),(array_agg(id))[1] into matches,target from public.property where company_id=cid and code=trim(data->>'property_code');
    if matches<>1 then raise exception 'Código do imóvel inexistente ou ambíguo nesta imobiliária'; end if;
    select id into landlord from public.person where company_id=cid and document=regexp_replace(upper(data->>'landlord_document'),'[. /-]','','g') and not archived and roles && array['locador','proprietario'];
    select id into tenant from public.person where company_id=cid and document=regexp_replace(upper(data->>'tenant_document'),'[. /-]','','g') and not archived and 'locatario'=any(roles);
    if landlord is null or tenant is null then raise exception 'Locador ou locatário não encontrado pelo CPF/CNPJ e papel'; end if;
    if (data->>'rent')::numeric<>round((data->>'rent')::numeric,2) or (data->>'admin_rate')::numeric<>round((data->>'admin_rate')::numeric,2) then raise exception 'Valores com mais de duas casas decimais'; end if;
    insert into public.rental_contract(company_id,code,property_id,landlord_id,tenant_id,start_date,end_date,rent,admin_rate,proration,due_day,due_month_offset,notes)
    values(cid,nullif(trim(data->>'code'),''),target,landlord,tenant,(data->>'start_date')::date,(data->>'end_date')::date,(data->>'rent')::numeric,(data->>'admin_rate')::numeric,data->>'proration',(data->>'due_day')::integer,(data->>'due_month_offset')::integer,'Importação assistida; origem: '||origin||'; referência: '||legacy) returning id into target;
   end if;
   insert into public.registry_import_reference(company_id,entity,source,legacy_id,record_id,payload) values(cid,entity_type,origin,legacy,target,data);
   made:=made+1;
   result:=result||jsonb_build_array(jsonb_build_object('row',n,'legacy_id',legacy,'status','create','message','Cadastro validado'));
  exception when others then
   failed:=failed+1; result:=result||jsonb_build_array(jsonb_build_object('row',n,'legacy_id',legacy,'status','error','message',sqlerrm));
  end;
 end loop;
 return jsonb_build_object('ready',failed=0,'created',made,'skipped',skipped,'failed',failed,'rows',result);
end $$;
revoke all on function private.apply_registry_import(uuid,text,text,jsonb) from public,anon,authenticated;

create function public.zimob_registry_import(input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare b public.registry_import_batch; cid uuid; action text:=input->>'action'; v_report jsonb; v_request uuid; kind text; origin text; items jsonb;
begin
 if auth.uid() is null then raise exception 'Entre na sua conta'; end if;
 if action='preview' then
  cid:=(input->>'company_id')::uuid;
  if cid is null or not(private.is_super_admin() or private.has_company_role(cid,array['owner','admin'])) then raise exception 'Imobiliária não encontrada ou sem permissão'; end if;
  kind:=input->>'entity';origin:=lower(trim(input->>'source'));items:=input->'rows';v_request:=(input->>'request_id')::uuid;
  if kind is null or kind not in ('people','properties','contracts') or origin is null or length(origin) not between 2 and 80 or v_request is null or jsonb_typeof(items) is distinct from 'array' then raise exception 'Dados da importação inválidos'; end if;
  if jsonb_array_length(items) not between 1 and 100 or octet_length(items::text)>2000000 then raise exception 'Limite de 100 registros e 2 MB por lote'; end if;
  -- Serialize imports for a tenant before deduplication and validation.
  perform 1 from public.company where id=cid for update;
  select * into b from public.registry_import_batch where company_id=cid and request_id=v_request;
  if b.id is not null then
   if (b.entity,b.source,b.rows) is distinct from (kind,origin,items) then raise exception 'Identificador reutilizado com outros dados'; end if;
   return jsonb_build_object('id',b.id,'status',b.status,'report',b.report);
  end if;
 elsif action='commit' then
  select * into b from public.registry_import_batch where id=(input->>'batch_id')::uuid;
  if b.id is null or not(private.is_super_admin() or private.has_company_role(b.company_id,array['owner','admin'])) then raise exception 'Lote não encontrado ou sem permissão'; end if;
  cid:=b.company_id;
  perform 1 from public.company where id=cid for update;
  select * into b from public.registry_import_batch where id=b.id for update;
  if b.status='committed' then return jsonb_build_object('id',b.id,'status',b.status,'report',b.report); end if;
  if b.created_at<now()-interval '24 hours' then raise exception 'Prévia expirada. Gere uma nova conferência'; end if;
  kind:=b.entity;origin:=b.source;items:=b.rows;
 else raise exception 'Ação inválida'; end if;
 -- Full validation uses the same writes and constraints as commit, in a rolled-back subtransaction.
 begin
  v_report:=private.apply_registry_import(cid,kind,origin,items);
  if action='preview' or not (v_report->>'ready')::boolean then raise exception using errcode='P9001',message='Rollback da conferência'; end if;
 exception when sqlstate 'P9001' then null;
 end;
 if action='preview' then
  insert into public.registry_import_batch(company_id,request_id,entity,source,rows,report,created_by) values(cid,v_request,kind,origin,items,v_report,auth.uid()) returning * into b;
 else
  update public.registry_import_batch set report=v_report,status=case when (v_report->>'ready')::boolean then 'committed' else 'preview' end,committed_at=case when (v_report->>'ready')::boolean then now() else null end where id=b.id returning * into b;
 end if;
 return jsonb_build_object('id',b.id,'status',b.status,'report',b.report);
end $$;
revoke all on function public.zimob_registry_import(jsonb) from public,anon;
grant execute on function public.zimob_registry_import(jsonb) to authenticated;
