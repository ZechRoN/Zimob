create table public.owner_portal_attachment (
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
 sender text not null check(sender in ('agency','landlord')),
 actor_id uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 foreign key(company_id,occurrence_id) references public.rental_occurrence(company_id,id) on delete cascade
);
create index portal_attachment_history on public.owner_portal_attachment(company_id,occurrence_id,created_at desc,id);
alter table public.owner_portal_attachment enable row level security;
revoke all on public.owner_portal_attachment from public,anon,authenticated;
create trigger audit_registry after insert or update on public.owner_portal_attachment for each row execute function private.audit_registry();

create function private.portal_attachment_storage(path text, uploading boolean) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists (
  select 1 from public.owner_portal_attachment d join public.rental_occurrence o on o.id=d.occurrence_id and o.company_id=d.company_id
  where d.object_path=path and not d.archived
   and (private.is_super_admin() or private.has_company_role(o.company_id,array['owner','admin','financeiro']) or private.owner_portal_contract_access(o.contract_id))
   and case when uploading then d.status='pending' and d.actor_id=auth.uid() else d.status='ready' or d.actor_id=auth.uid() end
 )
$$;
revoke all on function private.portal_attachment_storage(text,boolean) from public,anon;
grant execute on function private.portal_attachment_storage(text,boolean) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('rental-portal-files','rental-portal-files',false,10485760,array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
create policy portal_attachment_read on storage.objects for select to authenticated
using(bucket_id='rental-portal-files' and private.portal_attachment_storage(name,false));
create policy portal_attachment_upload on storage.objects for insert to authenticated
with check(bucket_id='rental-portal-files' and private.portal_attachment_storage(name,true));
-- No client UPDATE/DELETE policy: a received file cannot be replaced or removed through this bucket.

create function public.zimob_portal_attachment(input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare o public.rental_occurrence; d public.owner_portal_attachment; staff boolean; action text:=coalesce(input->>'action','list'); page_number integer:=coalesce((input->>'page')::integer,0); include_archived boolean:=coalesce((input->>'include_archived')::boolean,false); result jsonb; meta jsonb;
begin
 if auth.uid() is null then raise exception 'Sem permissão'; end if;
 select * into o from public.rental_occurrence where id=(input->>'occurrence_id')::uuid for update;
 staff:=coalesce(private.is_super_admin() or private.has_company_role(o.company_id,array['owner','admin','financeiro']),false);
 if o.id is null or not(staff or private.owner_portal_contract_access(o.contract_id)) then raise exception 'Sem permissão para estes anexos'; end if;
 if page_number<0 or page_number>499 then raise exception 'Página inválida'; end if;
 if action='prepare' then
  insert into public.owner_portal_attachment(id,company_id,occurrence_id,title,file_name,mime_type,file_size,object_path,sender,actor_id)
  values((input->>'id')::uuid,o.company_id,o.id,trim(input->>'title'),trim(input->>'file_name'),input->>'mime_type',(input->>'file_size')::bigint,o.company_id::text||'/'||(input->>'id')::uuid::text||'/file',case when staff then 'agency' else 'landlord' end,auth.uid())
  on conflict(id) do nothing returning * into d;
  if d.id is null then
   select * into d from public.owner_portal_attachment where id=(input->>'id')::uuid;
   if d.actor_id is distinct from auth.uid() or d.occurrence_id is distinct from o.id or d.title is distinct from trim(input->>'title') or d.file_name is distinct from trim(input->>'file_name') or d.mime_type is distinct from input->>'mime_type' or d.file_size is distinct from (input->>'file_size')::bigint or d.archived then raise exception 'Identificador de reenvio inválido'; end if;
  end if;
  return jsonb_build_object('id',d.id,'object_path',d.object_path,'status',d.status);
 elsif action in ('confirm','archive') then
  select * into d from public.owner_portal_attachment where id=(input->>'id')::uuid and occurrence_id=o.id and company_id=o.company_id for update;
  if d.id is null or not(staff or d.actor_id=auth.uid()) then raise exception 'Sem permissão para alterar este anexo'; end if;
  if action='confirm' then
   if d.actor_id<>auth.uid() or d.archived then raise exception 'Somente quem enviou pode confirmar um anexo ativo'; end if;
   if d.status='pending' then
    select metadata into meta from storage.objects where bucket_id='rental-portal-files' and name=d.object_path;
    if meta is null then raise exception 'O arquivo ainda não foi recebido'; end if;
    if (meta->>'size')::numeric is distinct from d.file_size::numeric or meta->>'mimetype' is distinct from d.mime_type then raise exception 'Os metadados do arquivo não correspondem ao envio preparado'; end if;
    update public.owner_portal_attachment set status='ready' where id=d.id;
   end if;
  else
   if input->>'archived' is null then raise exception 'Informe a situação do arquivo'; end if;
   update public.owner_portal_attachment set archived=(input->>'archived')::boolean where id=d.id;
  end if;
  return jsonb_build_object('id',d.id);
 elsif action<>'list' then raise exception 'Ação inválida'; end if;
 with visible as (
  select * from public.owner_portal_attachment where occurrence_id=o.id and company_id=o.company_id
   and archived=include_archived and (status='ready' or actor_id=auth.uid()) and (not include_archived or staff or actor_id=auth.uid())
 ) select jsonb_build_object('count',(select count(*) from visible),'rows',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'title',r.title,'file_name',r.file_name,'mime_type',r.mime_type,'file_size',r.file_size,'object_path',r.object_path,'status',r.status,'archived',r.archived,'sender',r.sender,'created_at',r.created_at,'can_manage',staff or r.actor_id=auth.uid(),'can_confirm',r.actor_id=auth.uid()) order by r.created_at desc,r.id) from (select * from visible order by created_at desc,id limit 10 offset page_number*10) r),'[]'::jsonb)) into result;
 return result;
end $$;
revoke all on function public.zimob_portal_attachment(jsonb) from public,anon;
grant execute on function public.zimob_portal_attachment(jsonb) to authenticated;
