create table public.rental_occurrence (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.company(id) on delete cascade,
 contract_id uuid not null,
 title text not null check(length(trim(title)) between 3 and 200),
 description text not null check(length(trim(description)) between 3 and 5000),
 category text not null check(category in ('hydraulic','electrical','structural','other')),
 priority text not null check(priority in ('low','normal','high','urgent')),
 requester text not null check(requester in ('tenant','landlord','agency')),
 status text not null default 'open' check(status in ('open','analysis','waiting_owner','waiting_quote','approved','scheduled','working','completed')),
 responsible text not null check(length(trim(responsible)) between 2 and 200),
 due_date date,
 executor text check(length(executor)<=200),
 cost_party text check(cost_party in ('tenant','landlord','agency')),
 estimated_cost numeric(14,2) check(estimated_cost>=0),
 approved_by uuid,
 approved_name text,
 approved_at timestamptz,
 completed_at timestamptz,
 created_by uuid not null,
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp(),
 unique(company_id,id),
 foreign key(company_id,contract_id) references public.rental_contract(company_id,id),
 check((approved_by is null)=(approved_at is null)),
 check(approved_by is null or (estimated_cost is not null and cost_party is not null)),
 check((status='completed')=(completed_at is not null))
);
create table public.rental_occurrence_event (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.company(id) on delete cascade,
 occurrence_id uuid not null,
 kind text not null check(kind in ('created','updated','message')),
 body text not null check(length(trim(body)) between 1 and 5000),
 audience text not null default 'internal' check(audience in ('internal','landlord','tenant')),
 changes jsonb not null default '{}'::jsonb,
 actor_id uuid not null,
 actor_name text not null,
 created_at timestamptz not null default clock_timestamp(),
 foreign key(company_id,occurrence_id) references public.rental_occurrence(company_id,id)
);
create index rental_occurrence_contract on public.rental_occurrence(company_id,contract_id,created_at desc);
create index rental_occurrence_due on public.rental_occurrence(company_id,due_date) where status<>'completed';
create index rental_occurrence_events on public.rental_occurrence_event(company_id,occurrence_id,created_at,id);
alter table public.rental_occurrence enable row level security;
alter table public.rental_occurrence_event enable row level security;
revoke all on public.rental_occurrence,public.rental_occurrence_event from anon,authenticated;
grant select on public.rental_occurrence,public.rental_occurrence_event to authenticated;
create policy rental_occurrence_read on public.rental_occurrence for select to authenticated using(private.is_super_admin() or private.has_company_role(company_id,array['owner','admin','financeiro']));
create policy rental_occurrence_event_read on public.rental_occurrence_event for select to authenticated using(private.is_super_admin() or private.has_company_role(company_id,array['owner','admin','financeiro']));
create trigger audit_registry after insert or update on public.rental_occurrence for each row execute function private.audit_registry();

create function public.zimob_save_occurrence(input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o public.rental_occurrence; old_o public.rental_occurrence; c public.rental_contract;
 patch jsonb; event_changes jsonb; actor_name text; invalidated boolean:=false; note text:=trim(coalesce(input->>'note','')); audience text:=coalesce(input->>'audience','internal');
begin
 if auth.uid() is null then raise exception 'Sem permissão'; end if;
 if input ? 'id' then
  select * into o from public.rental_occurrence where id=(input->>'id')::uuid for update;
  if o.id is null or not(private.is_super_admin() or private.has_company_role(o.company_id,array['owner','admin','financeiro'])) then raise exception 'Sem permissão para esta ocorrência'; end if;
  if input->>'expected' is null or (input->>'expected')::timestamptz<>o.updated_at then raise exception 'Ocorrência atualizada por outra pessoa. Reabra e confira os dados'; end if;
  old_o:=o;
 else
  select * into c from public.rental_contract where id=(input->>'contract_id')::uuid;
  if c.id is null or not(private.is_super_admin() or private.has_company_role(c.company_id,array['owner','admin','financeiro'])) then raise exception 'Sem permissão para este contrato'; end if;
  if c.status='draft' then raise exception 'Ative o contrato em rascunho antes de abrir uma ocorrência'; end if;
  o.id:=gen_random_uuid();o.company_id:=c.company_id;o.contract_id:=c.id;o.status:='open';o.created_by:=auth.uid();o.created_at:=clock_timestamp();
 end if;
 select coalesce(nullif(trim(u.nome),''),u.email) into actor_name from public.company_user u where u.company_id=o.company_id and u.user_id=auth.uid();
 actor_name:=coalesce(actor_name,auth.jwt()->>'email','Administrador');
 select coalesce(jsonb_object_agg(e.key,e.value),'{}'::jsonb) into patch from jsonb_each(input) e where e.key=any(array['title','description','category','priority','requester','responsible','due_date','executor','cost_party','estimated_cost']);
 o:=jsonb_populate_record(o,patch);
 if old_o.id is not null and (o.estimated_cost is distinct from old_o.estimated_cost or o.cost_party is distinct from old_o.cost_party) then
  o.approved_by:=null;o.approved_at:=null;o.approved_name:=null;
  invalidated:=old_o.approved_by is not null;
  if invalidated then o.status:='waiting_quote'; end if;
 end if;
 if old_o.id is not null and input ? 'status' and not invalidated then o.status:=input->>'status'; end if;
 if audience not in ('internal','landlord','tenant') or length(note)>5000 then raise exception 'Comentário ou visibilidade inválidos'; end if;
 if old_o.id is not null and o.status is distinct from old_o.status and length(note)<3 then raise exception 'Informe um comentário para explicar a mudança de situação'; end if;
 if o.status in ('approved','scheduled','working') and o.approved_by is null then
  if o.status<>'approved' then raise exception 'Aprove o orçamento antes de agendar ou executar'; end if;
  if o.estimated_cost is null or o.cost_party is null then raise exception 'Informe orçamento e quem assume o custo antes de aprovar'; end if;
  if length(note)<3 then raise exception 'Informe um comentário de aprovação'; end if;
  o.approved_by:=auth.uid();o.approved_at:=clock_timestamp();o.approved_name:=actor_name;
 end if;
 if o.status='completed' then o.completed_at:=coalesce(old_o.completed_at,clock_timestamp()); else o.completed_at:=null; end if;
 o.updated_at:=clock_timestamp();
 if old_o.id is null then
  insert into public.rental_occurrence select (o).*;
  event_changes:=to_jsonb(o);
 else
  event_changes:=jsonb_build_object('before',to_jsonb(old_o),'after',to_jsonb(o));
  update public.rental_occurrence set title=o.title,description=o.description,category=o.category,priority=o.priority,requester=o.requester,responsible=o.responsible,due_date=o.due_date,executor=o.executor,cost_party=o.cost_party,estimated_cost=o.estimated_cost,status=o.status,approved_by=o.approved_by,approved_at=o.approved_at,approved_name=o.approved_name,completed_at=o.completed_at,updated_at=o.updated_at where id=o.id;
 end if;
 insert into public.rental_occurrence_event(company_id,occurrence_id,kind,body,audience,changes,actor_id,actor_name)
 values(o.company_id,o.id,case when old_o.id is null then 'created' else 'updated' end,case when note<>'' then note when old_o.id is null then 'Ocorrência aberta' else 'Dados do atendimento atualizados' end,audience,event_changes,auth.uid(),actor_name);
 return to_jsonb(o);
end $$;

create function public.zimob_add_occurrence_message(input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o public.rental_occurrence; e public.rental_occurrence_event; actor_name text;
begin
 if auth.uid() is null then raise exception 'Sem permissão'; end if;
 select * into o from public.rental_occurrence where id=(input->>'id')::uuid for update;
 if o.id is null or not(private.is_super_admin() or private.has_company_role(o.company_id,array['owner','admin','financeiro'])) then raise exception 'Sem permissão para esta ocorrência'; end if;
 select coalesce(nullif(trim(u.nome),''),u.email) into actor_name from public.company_user u where u.company_id=o.company_id and u.user_id=auth.uid();
 actor_name:=coalesce(actor_name,auth.jwt()->>'email','Administrador');
 insert into public.rental_occurrence_event(company_id,occurrence_id,kind,body,audience,actor_id,actor_name)
 values(o.company_id,o.id,'message',trim(input->>'body'),coalesce(input->>'audience','internal'),auth.uid(),actor_name) returning * into e;
 return to_jsonb(e);
end $$;
revoke all on function public.zimob_save_occurrence(jsonb),public.zimob_add_occurrence_message(jsonb) from public,anon;
grant execute on function public.zimob_save_occurrence(jsonb),public.zimob_add_occurrence_message(jsonb) to authenticated;
