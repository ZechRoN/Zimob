-- Explicit links to confirmed accounts. No account is granted access by this migration.
create table public.owner_portal_access (
 company_id uuid not null,
 person_id uuid primary key,
 user_id uuid not null references auth.users(id),
 enabled boolean not null default true,
 updated_at timestamptz not null default now(),
 foreign key(company_id,person_id) references public.person(company_id,id)
);
create index owner_portal_user on public.owner_portal_access(user_id) where enabled;
alter table public.owner_portal_access enable row level security;
revoke all on public.owner_portal_access from public,anon,authenticated;
grant select on public.owner_portal_access to authenticated;
create policy owner_portal_staff_read on public.owner_portal_access for select to authenticated using(private.is_super_admin() or private.has_company_role(company_id,array['owner','admin']));

create function public.zimob_owner_portal_access(input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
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
  insert into public.owner_portal_access(company_id,person_id,user_id) values(p.company_id,p.id,target)
  on conflict(person_id) do update set user_id=excluded.user_id,enabled=true,updated_at=now();
 elsif action='revoke' then
  update public.owner_portal_access set enabled=false,updated_at=now() where person_id=p.id;
 else raise exception 'Ação inválida'; end if;
 select to_jsonb(a) into new_row from public.owner_portal_access a where person_id=p.id;
 insert into public.registry_audit(company_id,record_id,entity,action,actor_id,before_data,after_data) values(p.company_id,p.id,'owner_portal_access',action,auth.uid(),old_row,new_row);
 return coalesce(new_row,'null'::jsonb);
end $$;

create function public.zimob_owner_portal(input jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare kind text:=coalesce(input->>'kind','properties'); page_number integer:=coalesce((input->>'page')::integer,0); result jsonb;
begin
 if auth.uid() is null then raise exception 'Entre na sua conta para acessar o portal'; end if;
 if kind not in ('properties','contracts','occurrences') or page_number<0 or page_number>499 then raise exception 'Consulta inválida'; end if;
 with allowed as (
  select a.company_id,a.person_id from public.owner_portal_access a
  join public.person p on p.id=a.person_id and p.company_id=a.company_id
  join public.company co on co.id=a.company_id
  where a.user_id=auth.uid() and a.enabled and not p.archived and p.roles && array['proprietario','locador'] and (co.status='active' or (co.status='trial' and (co.trial_ate is null or co.trial_ate >= (now() at time zone 'America/Fortaleza')::date)))
 ), contracts as (
  select c.* from public.rental_contract c where c.status in ('active','ended') and exists(select 1 from allowed a where a.company_id=c.company_id and a.person_id=c.landlord_id)
 ), rows as (
  select p.id, jsonb_build_object('id',p.id,'company',co.name,'title',p.title,'code',p.code,'status',p.status,'city',p.city,'neighborhood',p.neighborhood) as data
  from public.property p join public.company co on co.id=p.company_id where kind='properties' and (
   exists(select 1 from public.property_internal i join allowed a on a.company_id=i.company_id and a.person_id=i.owner_person_id where i.property_id=p.id and i.company_id=p.company_id)
   or exists(select 1 from contracts c where c.property_id=p.id and c.company_id=p.company_id))
  union all
  select c.id,jsonb_build_object('id',c.id,'company',co.name,'title',p.title,'code',c.code,'status',c.status,'start_date',c.start_date,'end_date',c.end_date,'termination_date',c.termination_date,'rent',c.rent)
  from contracts c join public.property p on p.id=c.property_id and p.company_id=c.company_id join public.company co on co.id=c.company_id where kind='contracts'
  union all
  select o.id,jsonb_build_object('id',o.id,'company',co.name,'title',o.title,'code',c.code,'status',o.status,'priority',o.priority,'category',o.category,'due_date',o.due_date)
  from public.rental_occurrence o join contracts c on c.id=o.contract_id and c.company_id=o.company_id join public.company co on co.id=o.company_id where kind='occurrences'
 ) select jsonb_build_object('count',(select count(*) from rows),'rows',coalesce((select jsonb_agg(data order by id) from (select * from rows order by id limit 20 offset page_number*20) r),'[]'::jsonb),'has_access',exists(select 1 from allowed)) into result;
 return result;
end $$;
revoke all on function public.zimob_owner_portal_access(jsonb),public.zimob_owner_portal(jsonb) from public,anon;
grant execute on function public.zimob_owner_portal_access(jsonb),public.zimob_owner_portal(jsonb) to authenticated;
