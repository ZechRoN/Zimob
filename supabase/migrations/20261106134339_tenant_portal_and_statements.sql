-- Existing portal grants do not automatically share financial records.
alter table public.owner_portal_access add column statements_enabled boolean not null default false;
create table public.tenant_portal_access (
 company_id uuid not null,
 person_id uuid primary key,
 user_id uuid not null references auth.users(id),
 enabled boolean not null default true,
 statements_enabled boolean not null default false,
 updated_at timestamptz not null default now(),
 foreign key(company_id,person_id) references public.person(company_id,id) on delete cascade
);
create index tenant_portal_user on public.tenant_portal_access(user_id) where enabled;
create table public.tenant_portal_message (
 id uuid primary key,
 company_id uuid not null,
 occurrence_id uuid not null,
 body text not null check(length(trim(body)) between 1 and 5000),
 sender text not null check(sender in ('agency','tenant')),
 actor_id uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 foreign key(company_id,occurrence_id) references public.rental_occurrence(company_id,id) on delete cascade
);
create index tenant_portal_messages on public.tenant_portal_message(company_id,occurrence_id,created_at desc,id);
alter table public.tenant_portal_access enable row level security;
alter table public.tenant_portal_message enable row level security;
revoke all on public.tenant_portal_access,public.tenant_portal_message from public,anon,authenticated;
grant select on public.tenant_portal_access,public.tenant_portal_message to authenticated;
create policy tenant_access_staff on public.tenant_portal_access for select to authenticated using(private.is_super_admin() or private.has_company_role(company_id,array['owner','admin']));
create policy tenant_message_staff on public.tenant_portal_message for select to authenticated using(private.is_super_admin() or private.has_company_role(company_id,array['owner','admin','financeiro']));

create function private.tenant_portal_contract_access(contract_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(
  select 1 from public.rental_contract c
  join public.tenant_portal_access a on a.company_id=c.company_id and a.person_id=c.tenant_id
  join public.person p on p.company_id=a.company_id and p.id=a.person_id
  join public.company co on co.id=a.company_id
  where c.id=contract_id and c.status in ('active','ended') and a.enabled and a.user_id=auth.uid() and not p.archived and 'locatario'=any(p.roles)
   and (co.status='active' or (co.status='trial' and (co.trial_ate is null or co.trial_ate >= (now() at time zone 'America/Fortaleza')::date)))
 )
$$;
revoke all on function private.tenant_portal_contract_access(uuid) from public,anon,authenticated;

create function public.zimob_tenant_portal(input jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare kind text:=coalesce(input->>'kind','properties');page_number integer:=coalesce((input->>'page')::integer,0);search_text text:=lower(trim(coalesce(input->>'search','')));status_filter text:=coalesce(input->>'filter','all');result jsonb;
begin
 if auth.uid() is null then raise exception 'Entre na sua conta'; end if;
 if kind not in ('properties','contracts','occurrences') or page_number<0 or page_number>499 or length(search_text)>120 or status_filter not in ('all','open','completed','overdue') or (kind<>'occurrences' and status_filter<>'all') then raise exception 'Consulta inválida'; end if;
 with contracts as materialized (
  select c.* from public.rental_contract c where private.tenant_portal_contract_access(c.id)
 ), records as (
  select p.id,jsonb_build_object('id',p.id,'company',co.name,'title',p.title,'code',p.code,'status',p.status,'city',p.city,'neighborhood',p.neighborhood) as data
  from public.property p join public.company co on co.id=p.company_id where kind='properties' and exists(select 1 from contracts c where c.property_id=p.id and c.company_id=p.company_id)
  union all
  select c.id,jsonb_build_object('id',c.id,'company',co.name,'title',p.title,'code',c.code,'status',c.status,'start_date',c.start_date,'end_date',c.end_date,'termination_date',c.termination_date,'rent',(private.rental_terms_at(c.id,date_trunc('month',(now() at time zone 'America/Fortaleza')::date)::date)).rent)
  from contracts c join public.property p on p.id=c.property_id and p.company_id=c.company_id join public.company co on co.id=c.company_id where kind='contracts'
  union all
  select o.id,jsonb_build_object('id',o.id,'company',co.name,'title',o.title,'code',c.code,'status',o.status,'priority',o.priority,'category',o.category,'due_date',o.due_date)
  from public.rental_occurrence o join contracts c on c.id=o.contract_id and c.company_id=o.company_id join public.company co on co.id=o.company_id where kind='occurrences'
   and private.tenant_occurrence_access(o.id)
 ), filtered as (
  select * from records where (search_text='' or position(search_text in lower(concat_ws(' ',data->>'title',data->>'code',data->>'company',data->>'city',data->>'neighborhood')))>0)
   and (status_filter='all' or (status_filter='open' and data->>'status'<>'completed') or (status_filter='completed' and data->>'status'='completed') or (status_filter='overdue' and data->>'status'<>'completed' and (data->>'due_date')::date<(now() at time zone 'America/Fortaleza')::date))
 ) select jsonb_build_object('count',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(data order by id) from (select * from filtered order by id limit 20 offset page_number*20) p),'[]'::jsonb),'has_access',exists(select 1 from public.tenant_portal_access a join public.person p on p.id=a.person_id and p.company_id=a.company_id join public.company co on co.id=a.company_id where a.user_id=auth.uid() and a.enabled and not p.archived and 'locatario'=any(p.roles) and (co.status='active' or (co.status='trial' and (co.trial_ate is null or co.trial_ate>=(now() at time zone 'America/Fortaleza')::date))))) into result;
 return result;
end $$;

create function public.zimob_tenant_conversation(input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare o public.rental_occurrence;staff boolean;action text:=coalesce(input->>'action','list');page_number integer:=coalesce((input->>'page')::integer,0);body text:=trim(input->>'body');m public.tenant_portal_message;sender text;result jsonb;
begin
 if auth.uid() is null then raise exception 'Sem permissão'; end if;
 select * into o from public.rental_occurrence where id=(input->>'id')::uuid for update;
 staff:=private.is_super_admin() or private.has_company_role(o.company_id,array['owner','admin','financeiro']);
 if o.id is null or not(coalesce(staff,false) or private.tenant_occurrence_access(o.id)) then raise exception 'Sem permissão para esta conversa'; end if;
 if page_number<0 or page_number>499 then raise exception 'Página inválida'; end if;
 if action='send' then
  if body is null or length(body) not between 1 and 5000 or input->>'message_id' is null then raise exception 'Informe uma mensagem de até 5000 caracteres'; end if;
  sender:=case when staff then 'agency' else 'tenant' end;
  insert into public.tenant_portal_message(id,company_id,occurrence_id,body,sender,actor_id) values((input->>'message_id')::uuid,o.company_id,o.id,body,sender,auth.uid()) on conflict(id) do nothing returning * into m;
  if m.id is null then
   select * into m from public.tenant_portal_message where id=(input->>'message_id')::uuid;
   if m.actor_id is distinct from auth.uid() or m.occurrence_id is distinct from o.id or m.body is distinct from body or m.sender is distinct from sender then raise exception 'Identificador de reenvio inválido'; end if;
  end if;
  return jsonb_build_object('id',m.id);
 elsif action<>'list' then raise exception 'Ação inválida'; end if;
 select jsonb_build_object('count',(select count(*) from public.tenant_portal_message where occurrence_id=o.id and company_id=o.company_id),'rows',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'body',r.body,'sender',r.sender,'created_at',r.created_at) order by r.created_at desc,r.id) from (select * from public.tenant_portal_message where occurrence_id=o.id and company_id=o.company_id order by created_at desc,id limit 20 offset page_number*20) r),'[]'::jsonb)) into result;
 return result;
end $$;

create function public.zimob_portal_statements(input jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare mode text:=coalesce(input->>'mode','landlord');page_number integer:=coalesce((input->>'page')::integer,0);result jsonb;
begin
 if auth.uid() is null then raise exception 'Entre na sua conta'; end if;
 if mode not in ('landlord','tenant') or page_number<0 or page_number>499 then raise exception 'Consulta inválida'; end if;
 with allowed as materialized (
  select f.*,c.code,p.title,co.name as company from public.rental_closing f
  join public.rental_contract c on c.id=f.contract_id and c.company_id=f.company_id
  join public.property p on p.id=c.property_id and p.company_id=c.company_id
  join public.company co on co.id=c.company_id
  where case when mode='tenant' then private.tenant_portal_contract_access(c.id) and exists(select 1 from public.tenant_portal_access a where a.company_id=c.company_id and a.person_id=c.tenant_id and a.user_id=auth.uid() and a.enabled and a.statements_enabled) else private.owner_portal_contract_access(c.id) and exists(select 1 from public.owner_portal_access a where a.company_id=c.company_id and a.person_id=c.landlord_id and a.user_id=auth.uid() and a.enabled and a.statements_enabled) end
 ), paged as (select * from allowed order by month desc,revision desc,id limit 20 offset page_number*20), records as (
  select f.month,f.revision,f.id,jsonb_build_object('id',f.id,'code',f.code,'title',f.title,'company',f.company,'month',to_char(f.month,'YYYY-MM'),'revision',f.revision,'status',f.status,'due_date',f.snapshot->'preview'->>'due_date','expected',(f.snapshot->'preview'->>case when mode='tenant' then 'tenant_total' else 'owner_total' end)::numeric,
   'received',coalesce((select sum(case when e.reverses_id is null then e.amount else -e.amount end) from public.rental_cash_entry e where e.closing_id=f.id and e.company_id=f.company_id and e.kind='receipt'),0),
   'lines',coalesce((select jsonb_agg(jsonb_build_object('title',l->'title','amount',l->'amount','debtor',l->'debtor','creditor',l->'creditor')) from jsonb_array_elements(f.snapshot->'preview'->'lines') l where mode='landlord' or l->>'debtor'='tenant' or l->>'creditor'='tenant'),'[]'::jsonb),
   'payments',coalesce((select jsonb_agg(jsonb_build_object('kind',e.kind,'amount',e.amount,'paid_on',e.paid_on,'reversal',e.reverses_id is not null) order by e.created_at,e.id) from public.rental_cash_entry e where e.closing_id=f.id and e.company_id=f.company_id and (mode='landlord' or e.kind='receipt')),'[]'::jsonb))
   ||case when mode='landlord' then jsonb_build_object('transferred',coalesce((select sum(case when e.reverses_id is null then e.amount else -e.amount end) from public.rental_cash_entry e where e.closing_id=f.id and e.company_id=f.company_id and e.kind='transfer'),0)) else '{}'::jsonb end as data
  from paged f
 ) select jsonb_build_object('count',(select count(*) from allowed),'rows',coalesce((select jsonb_agg(data order by month desc,revision desc,id) from records),'[]'::jsonb)) into result;
 return result;
end $$;
revoke all on function public.zimob_tenant_portal(jsonb),public.zimob_tenant_conversation(jsonb),public.zimob_portal_statements(jsonb) from public,anon;
grant execute on function public.zimob_tenant_portal(jsonb),public.zimob_tenant_conversation(jsonb),public.zimob_portal_statements(jsonb) to authenticated;
create or replace function public.zimob_tenant_portal_access(input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare p public.person; target uuid; action text:=coalesce(input->>'action','status'); old_row jsonb; new_row jsonb;
begin
 select * into p from public.person where id=(input->>'person_id')::uuid for update;
 if p.id is null or not(private.is_super_admin() or private.has_company_role(p.company_id,array['owner','admin'])) then raise exception 'Cadastro não encontrado ou sem permissão'; end if;
 select to_jsonb(a) into old_row from public.tenant_portal_access a where person_id=p.id;
 if action='status' then return coalesce(old_row,'null'::jsonb); end if;
 if action='grant' then
  if p.archived or not(p.roles && array['locatario']) then raise exception 'Selecione um locatário ou locador ativo'; end if;
  if p.email is null or lower(trim(input->>'email')) is distinct from p.email then raise exception 'Confira o email cadastrado da pessoa'; end if;
  select id into target from auth.users where lower(email)=p.email and email_confirmed_at is not null;
  if target is null then raise exception 'O locatário precisa criar e confirmar sua conta no portal com o email cadastrado'; end if;
  insert into public.tenant_portal_access(company_id,person_id,user_id,statements_enabled) values(p.company_id,p.id,target,coalesce((input->>'statements_enabled')::boolean,false))
  on conflict(person_id) do update set user_id=excluded.user_id,enabled=true,statements_enabled=excluded.statements_enabled,updated_at=now();
 elsif action='revoke' then
  update public.tenant_portal_access set enabled=false,updated_at=now() where person_id=p.id;
 else raise exception 'Ação inválida'; end if;
 select to_jsonb(a) into new_row from public.tenant_portal_access a where person_id=p.id;
 insert into public.registry_audit(company_id,record_id,entity,action,actor_id,before_data,after_data) values(p.company_id,p.id,'tenant_portal_access',action,auth.uid(),old_row,new_row);
 return coalesce(new_row,'null'::jsonb);
end $$;
create function public.zimob_tenant_request(input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.rental_contract; o public.rental_occurrence; request_id uuid:=(input->>'id')::uuid; inserted uuid; title text:=trim(input->>'title'); body text:=trim(input->>'description'); category text:=input->>'category'; priority text:=input->>'priority';
begin
 if auth.uid() is null then raise exception 'Sem permissão'; end if;
 select * into c from public.rental_contract where id=(input->>'contract_id')::uuid for share;
 if c.id is null or c.status<>'active' or not private.tenant_portal_contract_access(c.id) then raise exception 'Selecione um contrato ativo liberado para sua conta'; end if;
 if request_id is null or title is null or length(title) not between 3 and 200 or body is null or length(body) not between 3 and 5000
  or category is null or category not in ('hydraulic','electrical','structural','other') or priority is null or priority not in ('low','normal','high','urgent') then raise exception 'Confira o título, descrição, categoria e urgência'; end if;
 insert into public.rental_occurrence(id,company_id,contract_id,title,description,category,priority,requester,responsible,created_by)
 values(request_id,c.company_id,c.id,title,body,category,priority,'tenant','Triagem da imobiliária',auth.uid())
 on conflict(id) do nothing returning id into inserted;
 if inserted is null then
  select * into o from public.rental_occurrence where id=request_id;
  if o.created_by is distinct from auth.uid() or o.contract_id is distinct from c.id or o.title is distinct from title or o.description is distinct from body or o.category is distinct from category or o.priority is distinct from priority then raise exception 'Identificador de reenvio inválido'; end if;
 else
  insert into public.rental_occurrence_event(company_id,occurrence_id,kind,body,actor_id,actor_name)
  values(c.company_id,request_id,'created','Solicitação recebida pelo Portal do Locatário',auth.uid(),'Locatário pelo portal');
  insert into public.tenant_portal_message(id,company_id,occurrence_id,body,sender,actor_id)
  values(gen_random_uuid(),c.company_id,request_id,body,'tenant',auth.uid());
 end if;
 return jsonb_build_object('id',request_id);
end $$;
revoke all on function public.zimob_tenant_portal_access(jsonb),public.zimob_tenant_request(jsonb) from public,anon; grant execute on function public.zimob_tenant_portal_access(jsonb),public.zimob_tenant_request(jsonb) to authenticated;
create table public.tenant_portal_attachment (
 id uuid primary key,
 company_id uuid not null,
 occurrence_id uuid not null,
 title text not null check(length(trim(title)) between 2 and 160),
 file_name text not null check(length(trim(file_name)) between 1 and 240),
 mime_type text not null check(mime_type in ('application/pdf','image/jpeg','image/png','image/webp')),
 file_size bigint not null check(file_size between 1 and 10485760),
 object_path text not null unique,
 status text not null default 'pending' check(status in ('pending','ready')),
 archived boolean not null default false,
 sender text not null check(sender in ('agency','tenant')),
 actor_id uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 foreign key(company_id,occurrence_id) references public.rental_occurrence(company_id,id) on delete cascade
);
create index tenant_attachment_history on public.tenant_portal_attachment(company_id,occurrence_id,created_at desc,id);
alter table public.tenant_portal_attachment enable row level security;
revoke all on public.tenant_portal_attachment from public,anon,authenticated;
create trigger audit_registry after insert or update on public.tenant_portal_attachment for each row execute function private.audit_registry();

create function private.tenant_occurrence_access(occurrence_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.rental_occurrence o where o.id=occurrence_id and private.tenant_portal_contract_access(o.contract_id) and (o.created_by=auth.uid() or exists(select 1 from public.tenant_portal_message m where m.occurrence_id=o.id and m.company_id=o.company_id) or exists(select 1 from public.tenant_portal_attachment d where d.occurrence_id=o.id and d.company_id=o.company_id and d.status='ready' and not d.archived and d.sender='agency')))
$$;
revoke all on function private.tenant_occurrence_access(uuid) from public,anon,authenticated;
create function private.tenant_attachment_storage(path text, uploading boolean) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists (
  select 1 from public.tenant_portal_attachment d join public.rental_occurrence o on o.id=d.occurrence_id and o.company_id=d.company_id
  where d.object_path=path and not d.archived
   and (private.is_super_admin() or private.has_company_role(o.company_id,array['owner','admin','financeiro']) or private.tenant_occurrence_access(o.id))
   and case when uploading then d.status='pending' and d.actor_id=auth.uid() else d.status='ready' or d.actor_id=auth.uid() end
 )
$$;
revoke all on function private.tenant_attachment_storage(text,boolean) from public,anon;
grant execute on function private.tenant_attachment_storage(text,boolean) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('rental-tenant-files','rental-tenant-files',false,10485760,array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
create policy tenant_attachment_read on storage.objects for select to authenticated
using(bucket_id='rental-tenant-files' and private.tenant_attachment_storage(name,false));
create policy tenant_attachment_upload on storage.objects for insert to authenticated
with check(bucket_id='rental-tenant-files' and private.tenant_attachment_storage(name,true));
-- No client UPDATE/DELETE policy: a received file cannot be replaced or removed through this bucket.

create function public.zimob_tenant_attachment(input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare o public.rental_occurrence; d public.tenant_portal_attachment; staff boolean; action text:=coalesce(input->>'action','list'); page_number integer:=coalesce((input->>'page')::integer,0); include_archived boolean:=coalesce((input->>'include_archived')::boolean,false); result jsonb; meta jsonb;
begin
 if auth.uid() is null then raise exception 'Sem permissão'; end if;
 select * into o from public.rental_occurrence where id=(input->>'occurrence_id')::uuid for update;
 staff:=coalesce(private.is_super_admin() or private.has_company_role(o.company_id,array['owner','admin','financeiro']),false);
 if o.id is null or not(staff or private.tenant_occurrence_access(o.id)) then raise exception 'Sem permissão para estes anexos'; end if;
 if page_number<0 or page_number>499 then raise exception 'Página inválida'; end if;
 if action='prepare' then
  insert into public.tenant_portal_attachment(id,company_id,occurrence_id,title,file_name,mime_type,file_size,object_path,sender,actor_id)
  values((input->>'id')::uuid,o.company_id,o.id,trim(input->>'title'),trim(input->>'file_name'),input->>'mime_type',(input->>'file_size')::bigint,o.company_id::text||'/'||(input->>'id')::uuid::text||'/file',case when staff then 'agency' else 'tenant' end,auth.uid())
  on conflict(id) do nothing returning * into d;
  if d.id is null then
   select * into d from public.tenant_portal_attachment where id=(input->>'id')::uuid;
   if d.actor_id is distinct from auth.uid() or d.occurrence_id is distinct from o.id or d.title is distinct from trim(input->>'title') or d.file_name is distinct from trim(input->>'file_name') or d.mime_type is distinct from input->>'mime_type' or d.file_size is distinct from (input->>'file_size')::bigint or d.archived then raise exception 'Identificador de reenvio inválido'; end if;
  end if;
  return jsonb_build_object('id',d.id,'object_path',d.object_path,'status',d.status);
 elsif action in ('confirm','archive') then
  select * into d from public.tenant_portal_attachment where id=(input->>'id')::uuid and occurrence_id=o.id and company_id=o.company_id for update;
  if d.id is null or not(staff or d.actor_id=auth.uid()) then raise exception 'Sem permissão para alterar este anexo'; end if;
  if action='confirm' then
   if d.actor_id<>auth.uid() or d.archived then raise exception 'Somente quem enviou pode confirmar um anexo ativo'; end if;
   if d.status='pending' then
    select metadata into meta from storage.objects where bucket_id='rental-tenant-files' and name=d.object_path;
    if meta is null then raise exception 'O arquivo ainda não foi recebido'; end if;
    if (meta->>'size')::numeric is distinct from d.file_size::numeric or meta->>'mimetype' is distinct from d.mime_type then raise exception 'Os metadados do arquivo não correspondem ao envio preparado'; end if;
    update public.tenant_portal_attachment set status='ready' where id=d.id;
   end if;
  else
   if input->>'archived' is null then raise exception 'Informe a situação do arquivo'; end if;
   update public.tenant_portal_attachment set archived=(input->>'archived')::boolean where id=d.id;
  end if;
  return jsonb_build_object('id',d.id);
 elsif action<>'list' then raise exception 'Ação inválida'; end if;
 with visible as (
  select * from public.tenant_portal_attachment where occurrence_id=o.id and company_id=o.company_id
   and archived=include_archived and (status='ready' or actor_id=auth.uid()) and (not include_archived or staff or actor_id=auth.uid())
 ) select jsonb_build_object('count',(select count(*) from visible),'rows',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'title',r.title,'file_name',r.file_name,'mime_type',r.mime_type,'file_size',r.file_size,'object_path',r.object_path,'status',r.status,'archived',r.archived,'sender',r.sender,'created_at',r.created_at,'can_manage',staff or r.actor_id=auth.uid(),'can_confirm',r.actor_id=auth.uid()) order by r.created_at desc,r.id) from (select * from visible order by created_at desc,id limit 10 offset page_number*10) r),'[]'::jsonb)) into result;
 return result;
end $$;
revoke all on function public.zimob_tenant_attachment(jsonb) from public,anon;
grant execute on function public.zimob_tenant_attachment(jsonb) to authenticated;



create or replace function public.zimob_owner_portal_access(input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare p public.person; target uuid; action text:=coalesce(input->>'action','status'); old_row jsonb; new_row jsonb;
begin
 select * into p from public.person where id=(input->>'person_id')::uuid for update;
 if p.id is null or not(private.is_super_admin() or private.has_company_role(p.company_id,array['owner','admin'])) then raise exception 'Cadastro não encontrado ou sem permissão'; end if;
 select to_jsonb(a) into old_row from public.owner_portal_access a where person_id=p.id;
 if action='status' then return coalesce(old_row,'null'::jsonb); end if;
 if action='grant' then
  if p.archived or not(p.roles && array['proprietario','locador']) then raise exception 'Selecione um proprietário ou locador ativo'; end if;
  if p.email is null or lower(trim(input->>'email')) is distinct from p.email then raise exception 'Confira o email cadastrado da pessoa'; end if;
  select id into target from auth.users where lower(email)=p.email and email_confirmed_at is not null;
  if target is null then raise exception 'O proprietário precisa criar e confirmar sua conta no portal com o email cadastrado'; end if;
  insert into public.owner_portal_access(company_id,person_id,user_id,statements_enabled) values(p.company_id,p.id,target,coalesce((input->>'statements_enabled')::boolean,false))
  on conflict(person_id) do update set user_id=excluded.user_id,enabled=true,statements_enabled=excluded.statements_enabled,updated_at=now();
 elsif action='revoke' then
  update public.owner_portal_access set enabled=false,updated_at=now() where person_id=p.id;
 else raise exception 'Ação inválida'; end if;
 select to_jsonb(a) into new_row from public.owner_portal_access a where person_id=p.id;
 insert into public.registry_audit(company_id,record_id,entity,action,actor_id,before_data,after_data) values(p.company_id,p.id,'owner_portal_access',action,auth.uid(),old_row,new_row);
 return coalesce(new_row,'null'::jsonb);
end $$;
