-- Immutable proposals shared explicitly; owner decisions do not post financial entries.
create table public.owner_portal_quote (
 id uuid primary key,
 company_id uuid not null,
 occurrence_id uuid not null,
 landlord_id uuid not null,
 title text not null check(length(trim(title)) between 3 and 200),
 description text not null check(length(trim(description)) between 3 and 4000),
 provider text not null check(length(trim(provider)) between 2 and 200),
 amount_cents bigint not null check(amount_cents between 1 and 999999999),
 valid_until date not null check(valid_until between date '1900-01-01' and date '2199-12-31'),
 status text not null default 'pending' check(status in ('pending','accepted','declined','withdrawn')),
 actor_id uuid not null references auth.users(id),
 created_at timestamptz not null default clock_timestamp(),
 decided_by uuid references auth.users(id),
 decided_at timestamptz,
 reason text check(length(trim(reason)) between 3 and 2000),
 check((status='pending' and decided_by is null and decided_at is null and reason is null) or (status<>'pending' and decided_by is not null and decided_at is not null and reason is not null)),
 foreign key(company_id,occurrence_id) references public.rental_occurrence(company_id,id) on delete cascade,
 foreign key(company_id,landlord_id) references public.person(company_id,id) on delete cascade
);
create unique index portal_quote_one_pending on public.owner_portal_quote(occurrence_id) where status='pending';
create index portal_quote_history on public.owner_portal_quote(company_id,occurrence_id,created_at desc,id);
alter table public.owner_portal_quote enable row level security;
revoke all on public.owner_portal_quote from public,anon,authenticated;
create trigger audit_registry after insert or update on public.owner_portal_quote for each row execute function private.audit_registry();

create function public.zimob_portal_quote(input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare o public.rental_occurrence; c public.rental_contract; q public.owner_portal_quote;
 mode text:=coalesce(input->>'mode','owner'); action text:=coalesce(input->>'action','list'); page_number integer:=coalesce((input->>'page')::integer,0);
 title text:=trim(input->>'title'); description text:=trim(input->>'description'); provider text:=trim(input->>'provider'); amount bigint; expiry date; decision_reason text:=trim(input->>'reason'); result jsonb;
begin
 if auth.uid() is null or mode not in ('owner','staff') then raise exception 'Sem permissão'; end if;
 select * into o from public.rental_occurrence where id=(input->>'occurrence_id')::uuid for update;
 select * into c from public.rental_contract where id=o.contract_id and company_id=o.company_id for share;
 if o.id is null or not coalesce((case when mode='staff' then private.is_super_admin() or private.has_company_role(o.company_id,array['owner','admin','financeiro']) else private.owner_portal_contract_access(c.id) end),false) then raise exception 'Sem permissão para este orçamento'; end if;
 if page_number<0 or page_number>499 then raise exception 'Página inválida'; end if;
 if action='list' then
  select jsonb_build_object('count',(select count(*) from public.owner_portal_quote where occurrence_id=o.id and (mode='staff' or landlord_id=c.landlord_id)),
   'can_publish',mode='staff' and c.status='active' and o.status<>'completed',
   'rows',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'title',r.title,'description',r.description,'provider',r.provider,'amount_cents',r.amount_cents,'valid_until',r.valid_until,'status',r.status,'created_at',r.created_at,'decided_at',r.decided_at,'reason',r.reason,'expired',r.valid_until<(now() at time zone 'America/Fortaleza')::date,'can_decide',mode='owner' and r.status='pending' and r.valid_until>=(now() at time zone 'America/Fortaleza')::date and c.status='active' and o.status<>'completed' and r.landlord_id=c.landlord_id) order by r.created_at desc,r.id) from (
   select * from public.owner_portal_quote where occurrence_id=o.id and (mode='staff' or landlord_id=c.landlord_id) order by created_at desc,id limit 10 offset page_number*10) r),'[]'::jsonb)) into result;
  return result;
 end if;
 if input->>'confirmed' is distinct from 'true' then raise exception 'Confirme a ação sobre este orçamento'; end if;
 if action='publish' then
  if mode<>'staff' then raise exception 'Sem permissão para compartilhar orçamento'; end if;
  if input->>'amount_cents' is null or (input->>'amount_cents') !~ '^[0-9]{1,9}$' then raise exception 'Confira o valor em centavos'; end if;
  amount:=(input->>'amount_cents')::bigint;
  if amount<1 or amount>999999999 then raise exception 'Confira o valor em centavos'; end if;
  if title is null or length(title) not between 3 and 200 or description is null or length(description) not between 3 and 4000 or provider is null or length(provider) not between 2 and 200 or input->>'id' is null then raise exception 'Confira serviço, descrição e prestador'; end if;
  expiry:=(input->>'valid_until')::date;
  if expiry is null or expiry>(date '2199-12-31') then raise exception 'Confira a validade do orçamento'; end if;
  -- Same identifier can be retried even after a decision, without reposting a message.
  select * into q from public.owner_portal_quote where id=(input->>'id')::uuid;
  if q.id is not null then
   if q.company_id is distinct from o.company_id or q.occurrence_id is distinct from o.id or q.actor_id is distinct from auth.uid() or q.title is distinct from title or q.description is distinct from description or q.provider is distinct from provider or q.amount_cents is distinct from amount or q.valid_until is distinct from expiry then raise exception 'Identificador de reenvio inválido'; end if;
   return jsonb_build_object('id',q.id);
  end if;
  if c.status<>'active' or o.status='completed' then raise exception 'Use um atendimento aberto de contrato ativo'; end if;
  if expiry<(now() at time zone 'America/Fortaleza')::date then raise exception 'Confira a validade do orçamento'; end if;
  if exists(select 1 from public.owner_portal_quote where occurrence_id=o.id and status='pending') then raise exception 'Já existe orçamento pendente. Retire a proposta anterior antes de compartilhar outra'; end if;
  insert into public.owner_portal_quote(id,company_id,occurrence_id,landlord_id,title,description,provider,amount_cents,valid_until,actor_id)
  values((input->>'id')::uuid,o.company_id,o.id,c.landlord_id,title,description,provider,amount,expiry,auth.uid()) returning * into q;
  insert into public.owner_portal_message(id,company_id,occurrence_id,body,sender,actor_id)
  values(gen_random_uuid(),o.company_id,o.id,'Um orçamento de manutenção foi compartilhado. Consulte Orçamentos de manutenção dentro deste atendimento.','agency',auth.uid());
  return jsonb_build_object('id',q.id);
 end if;
 if action not in ('accept','decline','withdraw') or (action='withdraw' and mode<>'staff') or (action in ('accept','decline') and mode<>'owner') then raise exception 'Sem permissão para esta ação'; end if;
 if decision_reason is null or length(decision_reason) not between 3 and 2000 then raise exception 'Informe um comentário de 3 a 2000 caracteres'; end if;
 select * into q from public.owner_portal_quote where id=(input->>'id')::uuid and company_id=o.company_id and occurrence_id=o.id for update;
 if q.id is null or (mode='owner' and q.landlord_id<>c.landlord_id) then raise exception 'Orçamento não encontrado ou sem permissão'; end if;
 if q.status<>'pending' then
  if q.status=(case action when 'accept' then 'accepted' when 'decline' then 'declined' else 'withdrawn' end) and q.decided_by=auth.uid() and q.reason=decision_reason then return jsonb_build_object('id',q.id); end if;
  raise exception 'Orçamento já decidido ou retirado. Atualize a lista';
 end if;
 if action<>'withdraw' and (c.status<>'active' or o.status='completed') then raise exception 'Contrato ou atendimento encerrado. Consulte a imobiliária'; end if;
 if action<>'withdraw' and q.valid_until<(now() at time zone 'America/Fortaleza')::date then raise exception 'Orçamento expirado. Solicite uma nova proposta'; end if;
 update public.owner_portal_quote set status=case action when 'accept' then 'accepted' when 'decline' then 'declined' else 'withdrawn' end,decided_by=auth.uid(),decided_at=clock_timestamp(),reason=decision_reason where id=q.id returning * into q;
 insert into public.owner_portal_message(id,company_id,occurrence_id,body,sender,actor_id)
 values(gen_random_uuid(),o.company_id,o.id,case when mode='staff' then 'A imobiliária retirou uma proposta de manutenção. Consulte Orçamentos de manutenção dentro deste atendimento.' else 'O proprietário registrou uma decisão sobre um orçamento de manutenção. Consulte Orçamentos de manutenção dentro deste atendimento.' end,case when mode='staff' then 'agency' else 'landlord' end,auth.uid());
 return jsonb_build_object('id',q.id);
end $$;
revoke all on function public.zimob_portal_quote(jsonb) from public,anon;
grant execute on function public.zimob_portal_quote(jsonb) to authenticated;
