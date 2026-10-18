-- Per-month exceptions never modify the recurring charge itself.
alter table public.rental_charge add constraint rental_charge_company_id_unique unique(company_id,id);
create table public.rental_charge_exception (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.company(id) on delete cascade,
 charge_id uuid not null,
 month date not null check(month between date '1900-01-01' and date '2199-12-01' and extract(day from month)=1),
 action text not null check(action in ('skip','replace')),
 amount numeric(14,2),
 reason text not null check(length(trim(reason)) between 3 and 1000),
 archived boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(charge_id,month),
 foreign key(company_id,charge_id) references public.rental_charge(company_id,id) on delete cascade,
 check((action='skip' and amount is null) or (action='replace' and amount between 0 and 999999999.99 and amount is not null))
);
create index rental_exception_company on public.rental_charge_exception(company_id,charge_id,month);
create function private.validate_rental_exception() returns trigger
language plpgsql security invoker set search_path='' as $$
declare charge public.rental_charge;
begin
 if TG_OP='UPDATE' and (new.id<>old.id or new.company_id<>old.company_id or new.charge_id<>old.charge_id or new.month<>old.month or new.created_at<>old.created_at) then raise exception 'Identidade e competência imutáveis'; end if;
 select * into charge from public.rental_charge where id=new.charge_id and company_id=new.company_id;
 if charge.id is null then raise exception 'Encargo não encontrado'; end if;
 if not new.archived and (charge.archived or new.month not between charge.start_month and charge.end_month) then raise exception 'Escolha um encargo ativo e uma competência dentro da vigência'; end if;
 return new;
end $$;
alter table public.rental_charge_exception enable row level security;
revoke all on public.rental_charge_exception from anon,authenticated;
grant select,insert,update on public.rental_charge_exception to authenticated;
create policy rental_exception_read on public.rental_charge_exception for select to authenticated using(private.is_super_admin() or private.has_company_role(company_id,array['owner','admin','financeiro']));
create policy rental_exception_insert on public.rental_charge_exception for insert to authenticated with check(private.is_super_admin() or private.has_company_role(company_id,array['owner','admin','financeiro']));
create policy rental_exception_update on public.rental_charge_exception for update to authenticated using(private.is_super_admin() or private.has_company_role(company_id,array['owner','admin','financeiro'])) with check(private.is_super_admin() or private.has_company_role(company_id,array['owner','admin','financeiro']));
create trigger validate_rental_exception before insert or update on public.rental_charge_exception for each row execute function private.validate_rental_exception();
create trigger touch_updated_at before update on public.rental_charge_exception for each row execute function private.touch_updated_at();
create trigger audit_registry after insert or update on public.rental_charge_exception for each row execute function private.audit_registry();

create or replace function public.zimob_rental_preview(input jsonb) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare c public.rental_contract; m date; last_day date; due_month date; due_date date;
 days integer; month_days integer; rent numeric; fee numeric; value numeric;
 lines jsonb:='[]'::jsonb; ch public.rental_charge; ex public.rental_charge_exception; tenant_total numeric; owner_total numeric; agency_total numeric;
begin
 if coalesce(input->>'month','') !~ '^[12][0-9]{3}-(0[1-9]|1[0-2])$' then raise exception 'Informe uma competência válida (AAAA-MM)'; end if;
 m:=((input->>'month')||'-01')::date;
 if m<date '1900-01-01' or m>date '2199-12-01' then raise exception 'Competência fora do intervalo permitido'; end if;
 select * into c from public.rental_contract where id=(input->>'contract_id')::uuid;
 if c.id is null then raise exception 'Contrato não encontrado'; end if;
 last_day:=(m+interval '1 month'-interval '1 day')::date;
 month_days:=extract(day from last_day)::integer;
 days:=greatest(0,least(last_day,c.end_date,coalesce(c.termination_date,c.end_date))-greatest(m,c.start_date)+1);
 due_month:=(m+make_interval(months=>c.due_month_offset))::date;
 due_date:=due_month+least(c.due_day,extract(day from due_month+interval '1 month'-interval '1 day')::integer)-1;
 if days>0 then
  rent:=case when c.proration='actual_days' then round(c.rent*days/month_days,2) else c.rent end;
  fee:=round(rent*c.admin_rate/100,2);
  lines:=jsonb_build_array(jsonb_build_object('title','Aluguel','amount',rent,'debtor','tenant','creditor','landlord','basis',case when c.proration='actual_days' then days||' / '||month_days||' dias' else 'Mês integral' end),jsonb_build_object('title','Administração','amount',fee,'debtor','landlord','creditor','agency','basis',c.admin_rate||'% sobre o aluguel calculado'));
  for ch in select * from public.rental_charge where contract_id=c.id and company_id=c.company_id and not archived and m between start_month and end_month order by created_at,id loop
   select * into ex from public.rental_charge_exception where charge_id=ch.id and company_id=c.company_id and month=m and not archived;
   value:=case when ex.action='skip' then 0 when ex.action='replace' then ex.amount when ch.prorate then round(ch.amount*days/month_days,2) else ch.amount end;
   lines:=lines||jsonb_build_array(jsonb_build_object('title',ch.title,'amount',value,'debtor',ch.debtor,'creditor',ch.creditor,'basis',case when ex.action='skip' then 'Não cobrar nesta competência: '||ex.reason when ex.action='replace' then 'Ajuste da competência: '||ex.reason when ch.prorate then days||' / '||month_days||' dias' else 'Valor integral do encargo' end));
  end loop;
 else rent:=0; fee:=0; end if;
 select coalesce(sum(case when l->>'debtor'='tenant' then (l->>'amount')::numeric else 0 end-case when l->>'creditor'='tenant' then (l->>'amount')::numeric else 0 end),0),
 coalesce(sum(case when l->>'creditor'='landlord' then (l->>'amount')::numeric else 0 end-case when l->>'debtor'='landlord' then (l->>'amount')::numeric else 0 end),0),
 coalesce(sum(case when l->>'creditor'='agency' then (l->>'amount')::numeric else 0 end-case when l->>'debtor'='agency' then (l->>'amount')::numeric else 0 end),0)
 into tenant_total,owner_total,agency_total from jsonb_array_elements(lines) l;
 return jsonb_build_object('month',input->>'month','days',days,'month_days',month_days,'due_date',due_date,'rent',rent,'admin_fee',fee,'tenant_total',tenant_total,'owner_total',owner_total,'agency_total',agency_total,'lines',lines);
end $$;
revoke all on function public.zimob_rental_preview(jsonb) from public,anon;
grant execute on function public.zimob_rental_preview(jsonb) to authenticated;
