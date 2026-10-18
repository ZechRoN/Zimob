-- Incremental migration. No customer data is imported or deleted.
create table public.person (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.company(id) on delete cascade,
 kind text not null check (kind in ('pf','pj')),
 name text not null check (length(trim(name)) between 2 and 160),
 document text,
 roles text[] not null check (cardinality(roles)>0 and roles <@ array['proprietario','locador','locatario','fiador','beneficiario','representante']),
 email text check (email is null or (length(email)<=200 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')),
 phone text check (length(phone)<=40),
 rg text check (length(rg)<=40),
 birth_date date,
 nationality text check (length(nationality)<=80),
 marital_status text check (length(marital_status)<=60),
 profession text check (length(profession)<=120),
 representative text check (length(representative)<=160),
 notes text check (length(notes)<=4000),
 archived boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(company_id,id),
 unique(company_id,document),
 check (document is null or (kind='pf' and document ~ '^[0-9]{11}$') or (kind='pj' and document ~ '^[A-Z0-9]{12}[0-9]{2}$'))
);
create index person_company_name on public.person(company_id,lower(name));
create unique index property_company_identity on public.property(company_id,id);

create table public.property_internal (
 property_id uuid primary key,
 company_id uuid not null references public.company(id) on delete cascade,
 owner_person_id uuid,
 iptu_registration text check (length(iptu_registration)<=100),
 electricity_provider text check (length(electricity_provider)<=120),
 electricity_account text check (length(electricity_account)<=100),
 water_provider text check (length(water_provider)<=120),
 water_account text check (length(water_account)<=100),
 condo_administrator text check (length(condo_administrator)<=160),
 notes text check (length(notes)<=4000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 foreign key(company_id,property_id) references public.property(company_id,id) on delete cascade,
 foreign key(company_id,owner_person_id) references public.person(company_id,id)
);

create table public.registry_audit (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.company(id) on delete cascade,
 record_id uuid not null,
 entity text not null,
 action text not null,
 actor_id uuid,
 before_data jsonb,
 after_data jsonb,
 created_at timestamptz not null default now()
);
create index registry_audit_record on public.registry_audit(company_id,record_id,created_at);

create function private.validate_registry() returns trigger language plpgsql set search_path='' as $$
begin
 if TG_OP='UPDATE' and new.company_id is distinct from old.company_id then
   raise exception 'Não é possível transferir registros entre imobiliárias';
 end if;
 if TG_TABLE_NAME='person' then
   if TG_OP='UPDATE' and new.id<>old.id then raise exception 'Identidade não pode ser alterada'; end if;
   new.name:=trim(new.name);
   new.document:=nullif(regexp_replace(upper(coalesce(new.document,'')), '[. /-]', '', 'g'),'');
   new.email:=nullif(lower(trim(new.email)),'');
   if new.birth_date>current_date then raise exception 'Data de nascimento inválida'; end if;
 else
   if TG_OP='UPDATE' and new.property_id<>old.property_id then raise exception 'Identidade não pode ser alterada'; end if;
   if new.owner_person_id is not null and
      (TG_OP='INSERT' or new.owner_person_id is distinct from old.owner_person_id) and not exists (
       select 1 from public.person where id=new.owner_person_id and company_id=new.company_id
       and not archived and 'proprietario'=any(roles)
      ) then raise exception 'Selecione um proprietário ativo da mesma imobiliária'; end if;
 end if;
 return new;
end $$;

create function private.audit_registry() returns trigger language plpgsql security definer set search_path='' as $$
declare snapshot jsonb:=to_jsonb(new);
begin
 insert into public.registry_audit(company_id,record_id,entity,action,actor_id,before_data,after_data)
 values(new.company_id,coalesce(snapshot->>'id',snapshot->>'property_id')::uuid,TG_TABLE_NAME,TG_OP,auth.uid(),
 case when TG_OP='UPDATE' then to_jsonb(old) else null end,snapshot);
 return new;
end $$;

do $$ declare t text; begin
 foreach t in array array['person','property_internal'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon,authenticated',t);
  execute format('grant select,insert,update on public.%I to authenticated',t);
  execute format('create policy registry_read on public.%I for select to authenticated using (private.is_super_admin() or private.has_company_role(company_id,array[''owner'',''admin'',''financeiro'']))',t);
  execute format('create trigger validate_registry before insert or update on public.%I for each row execute function private.validate_registry()',t);
  execute format('create trigger touch_updated_at before update on public.%I for each row execute function private.touch_updated_at()',t);
  execute format('create trigger audit_registry after insert or update on public.%I for each row execute function private.audit_registry()',t);
 end loop;
end $$;
create policy person_insert on public.person for insert to authenticated with check (private.is_super_admin() or private.has_company_role(company_id,array['owner','admin','financeiro']));
create policy person_update on public.person for update to authenticated using (private.is_super_admin() or private.has_company_role(company_id,array['owner','admin','financeiro'])) with check (private.is_super_admin() or private.has_company_role(company_id,array['owner','admin','financeiro']));
create policy property_internal_insert on public.property_internal for insert to authenticated with check (private.is_super_admin() or private.has_company_role(company_id,array['owner','admin']));
create policy property_internal_update on public.property_internal for update to authenticated using (private.is_super_admin() or private.has_company_role(company_id,array['owner','admin'])) with check (private.is_super_admin() or private.has_company_role(company_id,array['owner','admin']));
alter table public.registry_audit enable row level security;
revoke all on public.registry_audit from anon,authenticated;
grant select on public.registry_audit to authenticated;
create policy registry_audit_read on public.registry_audit for select to authenticated using (private.is_super_admin() or private.has_company_role(company_id,array['owner','admin','financeiro']));

-- Invoker privileges: all writes below are checked by the existing RLS policies.
-- Exceptions roll back both the marketing fields and internal details.
create function public.zimob_save_property(input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
 cid uuid:=(input->>'company_id')::uuid;
 pid uuid:=nullif(input->>'id','')::uuid;
 p public.property;
 details public.property_internal;
 patch jsonb;
 old_address jsonb;
 key text;
begin
 if jsonb_typeof(input->'property') is distinct from 'object' then raise exception 'Dados do imóvel inválidos'; end if;
 if pid is not null then
   select * into p from public.property where id=pid and company_id=cid for update;
   if p.id is null then raise exception 'Imóvel não encontrado'; end if;
 else
   p:=jsonb_populate_record(null::public.property,'{"price":0,"type":"apartamento","transaction":"venda","status":"disponivel","bedrooms":0,"bathrooms":0,"suites":0,"parking":0,"address":{},"photos":[],"features":[]}'::jsonb);
 end if;
 old_address:=case when jsonb_typeof(p.address)='object' then p.address else '{}'::jsonb end;
 select coalesce(jsonb_object_agg(e.key,e.value),'{}'::jsonb) into patch from jsonb_each(input->'property') e
 where e.key=any(array['title','description','price','type','transaction','status','address','city','neighborhood','state','zip_code','area_total','area_useful','bedrooms','suites','bathrooms','parking','condo_fee','iptu','photos','slug','code']);
 if patch ? 'address' and jsonb_typeof(patch->'address') is distinct from 'object' then raise exception 'Endereço inválido'; end if;
 patch:=jsonb_set(patch,'{address}',old_address||coalesce(patch->'address','{}'::jsonb));
 foreach key in array array['city','neighborhood','state','zip_code'] loop
   if patch ? key then patch:=jsonb_set(patch,array['address',key],patch->key); end if;
 end loop;
 p:=jsonb_populate_record(p,patch);
 if length(trim(coalesce(p.title,''))) not between 2 and 200 then raise exception 'Informe um título de 2 a 200 caracteres'; end if;
 if pid is null then
  insert into public.property(company_id,title,description,price,type,transaction,status,address,city,neighborhood,state,zip_code,area_total,area_useful,bedrooms,suites,bathrooms,parking,condo_fee,iptu,photos,slug,code)
  values(cid,p.title,p.description,p.price,p.type,p.transaction,p.status,p.address,p.city,p.neighborhood,p.state,p.zip_code,p.area_total,p.area_useful,p.bedrooms,p.suites,p.bathrooms,p.parking,p.condo_fee,p.iptu,p.photos,p.slug,p.code) returning id into pid;
 else
  update public.property set title=p.title,description=p.description,price=p.price,type=p.type,transaction=p.transaction,status=p.status,address=p.address,city=p.city,neighborhood=p.neighborhood,state=p.state,zip_code=p.zip_code,area_total=p.area_total,area_useful=p.area_useful,bedrooms=p.bedrooms,suites=p.suites,bathrooms=p.bathrooms,parking=p.parking,condo_fee=p.condo_fee,iptu=p.iptu,photos=p.photos,slug=p.slug,code=p.code where id=pid and company_id=cid;
  if not found then raise exception 'Sem permissão para editar este imóvel'; end if;
 end if;
 if input ? 'internal' then
  if jsonb_typeof(input->'internal') is distinct from 'object' then raise exception 'Dados internos inválidos'; end if;
  if not (private.is_super_admin() or private.has_company_role(cid,array['owner','admin'])) then raise exception 'Sem permissão para editar dados internos'; end if;
  select * into details from public.property_internal where property_id=pid and company_id=cid for update;
  select coalesce(jsonb_object_agg(e.key,e.value),'{}'::jsonb) into patch from jsonb_each(input->'internal') e
   where e.key=any(array['owner_person_id','iptu_registration','electricity_provider','electricity_account','water_provider','water_account','condo_administrator','notes']);
  details:=jsonb_populate_record(details,patch);
  if details.property_id is null then
  insert into public.property_internal(property_id,company_id,owner_person_id,iptu_registration,electricity_provider,electricity_account,water_provider,water_account,condo_administrator,notes)
  values(pid,cid,details.owner_person_id,details.iptu_registration,details.electricity_provider,details.electricity_account,details.water_provider,details.water_account,details.condo_administrator,details.notes)
  ;
  else
  update public.property_internal set owner_person_id=details.owner_person_id,iptu_registration=details.iptu_registration,electricity_provider=details.electricity_provider,electricity_account=details.electricity_account,water_provider=details.water_provider,water_account=details.water_account,condo_administrator=details.condo_administrator,notes=details.notes where property_id=pid and company_id=cid;
  end if;
 end if;
 return jsonb_build_object('id',pid);
end $$;
revoke all on function public.zimob_save_property(jsonb) from public,anon;
grant execute on function public.zimob_save_property(jsonb) to authenticated;
