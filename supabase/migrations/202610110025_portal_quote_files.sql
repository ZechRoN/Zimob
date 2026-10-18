-- Version-specific references to already explicitly shared, received portal files.
alter table public.owner_portal_quote add constraint portal_quote_scope_unique unique(company_id,occurrence_id,id);
alter table public.owner_portal_attachment add constraint portal_attachment_scope_unique unique(company_id,occurrence_id,id);
create table public.owner_portal_quote_file (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null,
 occurrence_id uuid not null,
 quote_id uuid not null,
 attachment_id uuid not null unique,
 active boolean not null default true,
 actor_id uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp(),
 foreign key(company_id,occurrence_id,quote_id) references public.owner_portal_quote(company_id,occurrence_id,id) on delete cascade,
 foreign key(company_id,occurrence_id,attachment_id) references public.owner_portal_attachment(company_id,occurrence_id,id) on delete cascade
);
create index portal_quote_files on public.owner_portal_quote_file(quote_id) where active;
alter table public.owner_portal_quote_file enable row level security;
revoke all on public.owner_portal_quote_file from public,anon,authenticated;
create trigger audit_registry after insert or update on public.owner_portal_quote_file for each row execute function private.audit_registry();

create function private.portal_quote_file_access(attachment uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists (
  select 1 from public.owner_portal_attachment d join public.rental_occurrence o on o.id=d.occurrence_id and o.company_id=d.company_id
  join public.rental_contract c on c.id=o.contract_id and c.company_id=o.company_id
  where d.id=attachment and (
   private.is_super_admin() or private.has_company_role(d.company_id,array['owner','admin','financeiro'])
   or (private.owner_portal_contract_access(c.id) and not exists (
    select 1 from public.owner_portal_quote_file f join public.owner_portal_quote q on q.id=f.quote_id
    where f.attachment_id=d.id and q.landlord_id<>c.landlord_id
   ))
  )
 )
$$;
revoke all on function private.portal_quote_file_access(uuid) from public,anon,authenticated;

create or replace function private.portal_attachment_storage(path text, uploading boolean) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists (
  select 1 from public.owner_portal_attachment d
  where d.object_path=path and not d.archived and private.portal_quote_file_access(d.id)
   and case when uploading then d.status='pending' and d.actor_id=auth.uid() else d.status='ready' or d.actor_id=auth.uid() end
 )
$$;

create function private.protect_quote_file_archive() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.archived is distinct from old.archived and exists(select 1 from public.owner_portal_quote_file where attachment_id=old.id and active) then
  raise exception 'Arquivo vinculado a um orçamento. Retire o vínculo da proposta pendente antes de arquivar. Após a decisão, o comprovante fica preservado';
 end if;
 return new;
end $$;
revoke all on function private.protect_quote_file_archive() from public,anon,authenticated;
create trigger protect_quote_file_archive before update on public.owner_portal_attachment for each row execute function private.protect_quote_file_archive();

-- Keep old application callers compatible while removing the direct bypass endpoint.
alter function public.zimob_portal_attachment(jsonb) rename to zimob_portal_attachment_base;
revoke all on function public.zimob_portal_attachment_base(jsonb) from public,anon,authenticated;
create function public.zimob_portal_attachment(input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; action text:=coalesce(input->>'action','list'); page_number integer:=coalesce((input->>'page')::integer,0); include_archived boolean:=coalesce((input->>'include_archived')::boolean,false); staff boolean; o public.rental_occurrence;
begin
 -- Original checks still authorize the occurrence, action and page. Results are never returned before the extra file scope filter.
 result:=public.zimob_portal_attachment_base(input);
 if action<>'list' then return result; end if;
 select * into o from public.rental_occurrence where id=(input->>'occurrence_id')::uuid;
 staff:=coalesce(private.is_super_admin() or private.has_company_role(o.company_id,array['owner','admin','financeiro']),false);
 with visible as (
  select d.* from public.owner_portal_attachment d where occurrence_id=o.id and company_id=o.company_id
   and archived=include_archived and (status='ready' or actor_id=auth.uid()) and (not include_archived or staff or actor_id=auth.uid())
   and private.portal_quote_file_access(d.id)
 ) select jsonb_build_object('count',(select count(*) from visible),'rows',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'title',r.title,'file_name',r.file_name,'mime_type',r.mime_type,'file_size',r.file_size,'object_path',r.object_path,'status',r.status,'archived',r.archived,'sender',r.sender,'created_at',r.created_at,
 'can_manage',(staff or r.actor_id=auth.uid()) and not exists(select 1 from public.owner_portal_quote_file where attachment_id=r.id and active),'quote_linked',exists(select 1 from public.owner_portal_quote_file where attachment_id=r.id and active),'can_confirm',r.actor_id=auth.uid()) order by r.created_at desc,r.id) from (select * from visible order by created_at desc,id limit 10 offset page_number*10) r),'[]'::jsonb)) into result;
 return result;
end $$;
revoke all on function public.zimob_portal_attachment(jsonb) from public,anon;
grant execute on function public.zimob_portal_attachment(jsonb) to authenticated;

create function private.portal_quote_files_revision(proposal uuid) returns text language sql stable security definer set search_path='' as $$
 select md5(coalesce(string_agg(id::text||':'||active::text||':'||extract(epoch from updated_at)::text,'|' order by id),'empty')) from public.owner_portal_quote_file where quote_id=proposal
$$;
revoke all on function private.portal_quote_files_revision(uuid) from public,anon,authenticated;

create function public.zimob_portal_quote_files(input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare o public.rental_occurrence; c public.rental_contract; q public.owner_portal_quote; d public.owner_portal_attachment; f public.owner_portal_quote_file;
 mode text:=coalesce(input->>'mode','owner'); action text:=coalesce(input->>'action','list'); page_number integer:=coalesce((input->>'page')::integer,0); can_manage boolean; can_bind boolean; result jsonb; desired boolean;
begin
 if auth.uid() is null or mode not in ('owner','staff') then raise exception 'Sem permissão'; end if;
 select * into o from public.rental_occurrence where id=(input->>'occurrence_id')::uuid for update;
 select * into c from public.rental_contract where id=o.contract_id and company_id=o.company_id for share;
 select * into q from public.owner_portal_quote where id=(input->>'quote_id')::uuid and occurrence_id=o.id and company_id=o.company_id for update;
 if q.id is null or not coalesce((case when mode='staff' then private.is_super_admin() or private.has_company_role(o.company_id,array['owner','admin','financeiro']) else private.owner_portal_contract_access(c.id) and q.landlord_id=c.landlord_id end),false) then raise exception 'Sem permissão para estes comprovantes'; end if;
 if page_number<0 or page_number>499 then raise exception 'Página inválida'; end if;
 can_manage:=mode='staff' and q.status='pending';
 can_bind:=can_manage and c.status='active' and o.status<>'completed' and q.landlord_id=c.landlord_id and q.valid_until>=(now() at time zone 'America/Fortaleza')::date;
 if action in ('list','candidates') then
  if action='candidates' and mode<>'staff' then raise exception 'Sem permissão para selecionar comprovantes'; end if;
  with visible as (
   select doc.* from public.owner_portal_attachment doc where doc.company_id=o.company_id and doc.occurrence_id=o.id and doc.status='ready' and not doc.archived and (
    (action='list' and exists(select 1 from public.owner_portal_quote_file where attachment_id=doc.id and quote_id=q.id and active))
    or (action='candidates' and can_bind and not exists(select 1 from public.owner_portal_quote_file where attachment_id=doc.id and (quote_id<>q.id or active)))
   )
  ) select jsonb_build_object('count',(select count(*) from visible),'can_manage',can_manage,'can_bind',can_bind,'files_revision',private.portal_quote_files_revision(q.id),'rows',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'title',r.title,'file_name',r.file_name,'mime_type',r.mime_type,'file_size',r.file_size,'object_path',r.object_path,'created_at',r.created_at) order by r.created_at desc,r.id) from (select * from visible order by created_at desc,id limit 10 offset page_number*10) r),'[]'::jsonb)) into result;
  return result;
 end if;
 if mode<>'staff' or action not in ('bind','unbind') then raise exception 'Sem permissão para alterar comprovantes'; end if;
 if input->>'confirmed' is distinct from 'true' then raise exception 'Confirme o vínculo do comprovante com esta proposta'; end if;
 select * into d from public.owner_portal_attachment where id=(input->>'attachment_id')::uuid and company_id=o.company_id and occurrence_id=o.id for update;
 if d.id is null then raise exception 'Arquivo recebido e ativo deste atendimento não encontrado'; end if;
 select * into f from public.owner_portal_quote_file where attachment_id=d.id for update;
 if f.id is not null and f.quote_id<>q.id then raise exception 'Arquivo já associado a outro orçamento. Envie uma nova cópia para a nova proposta'; end if;
 desired:=action='bind';
 if (f.id is not null and f.active=desired) or (f.id is null and not desired) then return jsonb_build_object('id',d.id); end if;
 if not can_manage then raise exception 'Orçamento já decidido ou retirado. Os comprovantes ficam preservados'; end if;
 if desired then
  if not can_bind then raise exception 'Use uma proposta válida e pendente do locador atual em contrato ativo'; end if;
  if d.status<>'ready' or d.archived then raise exception 'Selecione um arquivo recebido e ativo'; end if;
  if (select count(*) from public.owner_portal_quote_file where quote_id=q.id and active)>=10 then raise exception 'Limite de dez comprovantes por orçamento'; end if;
  if f.id is null then
   insert into public.owner_portal_quote_file(company_id,occurrence_id,quote_id,attachment_id,actor_id) values(o.company_id,o.id,q.id,d.id,auth.uid());
  else update public.owner_portal_quote_file set active=true,updated_at=clock_timestamp() where id=f.id; end if;
 else update public.owner_portal_quote_file set active=false,updated_at=clock_timestamp() where id=f.id;
 end if;
 insert into public.owner_portal_message(id,company_id,occurrence_id,body,sender,actor_id)
 values(gen_random_uuid(),o.company_id,o.id,'Os comprovantes de um orçamento de manutenção foram atualizados. Consulte a proposta dentro deste atendimento.','agency',auth.uid());
 return jsonb_build_object('id',d.id);
end $$;
revoke all on function public.zimob_portal_quote_files(jsonb) from public,anon;
grant execute on function public.zimob_portal_quote_files(jsonb) to authenticated;

-- Serialize against the same occurrence lock as binding and reject decisions over a stale file set.
alter function public.zimob_portal_quote(jsonb) rename to zimob_portal_quote_base;
revoke all on function public.zimob_portal_quote_base(jsonb) from public,anon,authenticated;
create function public.zimob_portal_quote(input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; revision text; proposal public.owner_portal_quote; action text:=coalesce(input->>'action','list'); mode text:=coalesce(input->>'mode','owner');
begin
 if mode='owner' and action in ('accept','decline') then
  -- Authorize and lock using the existing read path before inspecting any private proposal.
  perform public.zimob_portal_quote_base(jsonb_build_object('mode',mode,'occurrence_id',input->>'occurrence_id','action','list'));
  select * into proposal from public.owner_portal_quote where id=(input->>'id')::uuid and occurrence_id=(input->>'occurrence_id')::uuid;
  if proposal.id is null or proposal.landlord_id is distinct from (select landlord_id from public.rental_contract where id=(select contract_id from public.rental_occurrence where id=proposal.occurrence_id)) then raise exception 'Orçamento não encontrado ou sem permissão'; end if;
  revision:=private.portal_quote_files_revision(proposal.id);
  -- Existing clients can still decide proposals that have never had a linked file.
  if (input ? 'files_revision' or revision<>md5('empty')) and input->>'files_revision' is distinct from revision then
   raise exception 'Comprovantes atualizados. Atualize os comprovantes, confira os arquivos e confirme a decisão novamente';
  end if;
 end if;
 result:=public.zimob_portal_quote_base(input);
 if action='list' then
  result:=jsonb_set(result,'{rows}',coalesce((select jsonb_agg(row_data||jsonb_build_object('files_revision',private.portal_quote_files_revision((row_data->>'id')::uuid)) order by position) from jsonb_array_elements(result->'rows') with ordinality as rows(row_data,position)),'[]'::jsonb));
 end if;
 return result;
end $$;
revoke all on function public.zimob_portal_quote(jsonb) from public,anon;
grant execute on function public.zimob_portal_quote(jsonb) to authenticated;
