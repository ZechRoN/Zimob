-- Only new, explicitly shared messages enter this table. Legacy audience labels remain private.
-- Preserve the existing authorized company deletion flow for portal dependencies.
alter table public.owner_portal_access drop constraint owner_portal_access_company_id_person_id_fkey;
alter table public.owner_portal_access add constraint owner_portal_access_company_id_person_id_fkey foreign key(company_id,person_id) references public.person(company_id,id) on delete cascade;
create table public.owner_portal_message (
 id uuid primary key,
 company_id uuid not null,
 occurrence_id uuid not null,
 body text not null check(length(trim(body)) between 1 and 5000),
 sender text not null check(sender in ('agency','landlord')),
 actor_id uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 foreign key(company_id,occurrence_id) references public.rental_occurrence(company_id,id) on delete cascade
);
create index owner_portal_message_history on public.owner_portal_message(company_id,occurrence_id,created_at desc,id);
alter table public.owner_portal_message enable row level security;
revoke all on public.owner_portal_message from public,anon,authenticated;
grant select on public.owner_portal_message to authenticated;
create policy portal_message_staff on public.owner_portal_message for select to authenticated using(private.is_super_admin() or private.has_company_role(company_id,array['owner','admin','financeiro']));

create function private.owner_portal_contract_access(contract_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists (
  select 1 from public.rental_contract c
  join public.owner_portal_access a on a.company_id=c.company_id and a.person_id=c.landlord_id
  join public.person p on p.company_id=a.company_id and p.id=a.person_id
  join public.company co on co.id=a.company_id
  where c.id=contract_id and c.status in ('active','ended') and a.enabled and a.user_id=auth.uid()
   and not p.archived and p.roles && array['proprietario','locador']
   and (co.status='active' or (co.status='trial' and (co.trial_ate is null or co.trial_ate >= (now() at time zone 'America/Fortaleza')::date)))
 )
$$;
revoke all on function private.owner_portal_contract_access(uuid) from public,anon,authenticated;

create function public.zimob_portal_conversation(input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare o public.rental_occurrence; staff boolean; action text:=coalesce(input->>'action','list'); page_number integer:=coalesce((input->>'page')::integer,0); body text:=trim(input->>'body'); m public.owner_portal_message; sender text; result jsonb;
begin
 if auth.uid() is null then raise exception 'Sem permissão'; end if;
 select * into o from public.rental_occurrence where id=(input->>'id')::uuid for update;
 staff:=private.is_super_admin() or private.has_company_role(o.company_id,array['owner','admin','financeiro']);
 if o.id is null or not(coalesce(staff,false) or private.owner_portal_contract_access(o.contract_id)) then raise exception 'Sem permissão para esta conversa'; end if;
 if page_number<0 or page_number>499 then raise exception 'Página inválida'; end if;
 if action='send' then
  if body is null or length(body) not between 1 and 5000 or input->>'message_id' is null then raise exception 'Informe uma mensagem de até 5000 caracteres'; end if;
  sender:=case when staff then 'agency' else 'landlord' end;
  insert into public.owner_portal_message(id,company_id,occurrence_id,body,sender,actor_id)
  values((input->>'message_id')::uuid,o.company_id,o.id,body,sender,auth.uid()) on conflict(id) do nothing returning * into m;
  if m.id is null then
   select * into m from public.owner_portal_message where id=(input->>'message_id')::uuid;
   if m.actor_id is distinct from auth.uid() or m.occurrence_id is distinct from o.id or m.body is distinct from body or m.sender is distinct from sender then raise exception 'Identificador de reenvio inválido'; end if;
  end if;
  return jsonb_build_object('id',m.id);
 elsif action<>'list' then raise exception 'Ação inválida'; end if;
 select jsonb_build_object('count',(select count(*) from public.owner_portal_message where occurrence_id=o.id and company_id=o.company_id),
 'rows',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'body',r.body,'sender',r.sender,'created_at',r.created_at) order by r.created_at desc,r.id) from (
 select * from public.owner_portal_message where occurrence_id=o.id and company_id=o.company_id order by created_at desc,id limit 20 offset page_number*20) r),'[]'::jsonb)) into result;
 return result;
end $$;

create function public.zimob_owner_request(input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.rental_contract; o public.rental_occurrence; request_id uuid:=(input->>'id')::uuid; inserted uuid; title text:=trim(input->>'title'); body text:=trim(input->>'description'); category text:=input->>'category'; priority text:=input->>'priority';
begin
 if auth.uid() is null then raise exception 'Sem permissão'; end if;
 select * into c from public.rental_contract where id=(input->>'contract_id')::uuid for share;
 if c.id is null or c.status<>'active' or not private.owner_portal_contract_access(c.id) then raise exception 'Selecione um contrato ativo liberado para sua conta'; end if;
 if request_id is null or title is null or length(title) not between 3 and 200 or body is null or length(body) not between 3 and 5000
  or category is null or category not in ('hydraulic','electrical','structural','other') or priority is null or priority not in ('low','normal','high','urgent') then raise exception 'Confira o título, descrição, categoria e urgência'; end if;
 insert into public.rental_occurrence(id,company_id,contract_id,title,description,category,priority,requester,responsible,created_by)
 values(request_id,c.company_id,c.id,title,body,category,priority,'landlord','Triagem da imobiliária',auth.uid())
 on conflict(id) do nothing returning id into inserted;
 if inserted is null then
  select * into o from public.rental_occurrence where id=request_id;
  if o.created_by is distinct from auth.uid() or o.contract_id is distinct from c.id or o.title is distinct from title or o.description is distinct from body or o.category is distinct from category or o.priority is distinct from priority then raise exception 'Identificador de reenvio inválido'; end if;
 else
  insert into public.rental_occurrence_event(company_id,occurrence_id,kind,body,actor_id,actor_name)
  values(c.company_id,request_id,'created','Solicitação recebida pelo Portal do Proprietário',auth.uid(),'Proprietário pelo portal');
  insert into public.owner_portal_message(id,company_id,occurrence_id,body,sender,actor_id)
  values(gen_random_uuid(),c.company_id,request_id,body,'landlord',auth.uid());
 end if;
 return jsonb_build_object('id',request_id);
end $$;
revoke all on function public.zimob_portal_conversation(jsonb),public.zimob_owner_request(jsonb) from public,anon;
grant execute on function public.zimob_portal_conversation(jsonb),public.zimob_owner_request(jsonb) to authenticated;
