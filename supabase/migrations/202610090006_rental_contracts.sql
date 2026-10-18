create table public.rental_contract (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.company(id) on delete cascade,
 code text not null check(length(trim(code)) between 1 and 60),
 property_id uuid not null,
 landlord_id uuid not null,
 tenant_id uuid not null,
 start_date date not null check(start_date between date '1900-01-01' and date '2199-12-31'),
 end_date date not null check(end_date>=start_date and end_date<=date '2199-12-31'),
 termination_date date check(termination_date between start_date and end_date),
 rent numeric(14,2) not null check(rent>0 and rent<=999999999.99),
 admin_rate numeric(5,2) not null check(admin_rate between 0 and 100),
 proration text not null check(proration in ('actual_days','full_month')),
 due_day integer not null check(due_day between 1 and 31),
 due_month_offset integer not null check(due_month_offset in (0,1)),
 status text not null default 'draft' check(status in ('draft','active','ended')),
 notes text check(length(notes)<=4000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(company_id,id), unique(company_id,code),
 check(landlord_id<>tenant_id),
 check((status='ended')=(termination_date is not null)),
 foreign key(company_id,property_id) references public.property(company_id,id),
 foreign key(company_id,landlord_id) references public.person(company_id,id),
 foreign key(company_id,tenant_id) references public.person(company_id,id)
);
create index rental_contract_company on public.rental_contract(company_id,status,created_at desc);
create table public.rental_charge (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.company(id) on delete cascade,
 contract_id uuid not null,
 title text not null check(length(trim(title)) between 2 and 160),
 amount numeric(14,2) not null check(amount>0 and amount<=999999999.99),
 debtor text not null check(debtor in ('tenant','landlord','agency')),
 creditor text not null check(creditor in ('tenant','landlord','agency') and creditor<>debtor),
 start_month date not null check(start_month between date '1900-01-01' and date '2199-12-01' and extract(day from start_month)=1),
 end_month date not null check(end_month>=start_month and end_month<=date '2199-12-01' and extract(day from end_month)=1),
 prorate boolean not null,
 archived boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 foreign key(company_id,contract_id) references public.rental_contract(company_id,id) on delete cascade
);
create index rental_charge_contract on public.rental_charge(company_id,contract_id,start_month,end_month);

create function private.validate_rental() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if TG_OP='UPDATE' and (new.id<>old.id or new.company_id<>old.company_id or new.created_at<>old.created_at) then raise exception 'Identidade imutável'; end if;
 if TG_TABLE_NAME='rental_contract' then
  new.code:=trim(new.code);
  if TG_OP='INSERT' and new.status<>'draft' then raise exception 'Crie o contrato como rascunho'; end if;
  if TG_OP='UPDATE' then
   if old.status<>'draft' and (to_jsonb(new)-array['status','termination_date','updated_at']) is distinct from (to_jsonb(old)-array['status','termination_date','updated_at']) then raise exception 'Os termos de um contrato ativado são imutáveis'; end if;
   if (old.status='active' and new.status not in ('active','ended')) or (old.status='ended' and new is distinct from old and (to_jsonb(new)-'updated_at') is distinct from (to_jsonb(old)-'updated_at')) or (old.status='draft' and new.status='ended') then raise exception 'Transição de contrato inválida'; end if;
  end if;
  if TG_OP='INSERT' or new.status='draft' or (TG_OP='UPDATE' and old.status='draft') then
   if not exists(select 1 from public.person where id=new.landlord_id and company_id=new.company_id and not archived and roles && array['locador','proprietario']) then raise exception 'Selecione um locador ativo da imobiliária'; end if;
   if not exists(select 1 from public.person where id=new.tenant_id and company_id=new.company_id and not archived and 'locatario'=any(roles)) then raise exception 'Selecione um locatário ativo da imobiliária'; end if;
  end if;
 else
  if TG_OP='UPDATE' and new.contract_id<>old.contract_id then raise exception 'Vínculo de contrato imutável'; end if;
 end if;
 return new;
end $$;
do $$ declare t text; begin
 foreach t in array array['rental_contract','rental_charge'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon,authenticated',t);
  execute format('grant select,insert,update on public.%I to authenticated',t);
  execute format('create policy rental_read on public.%I for select to authenticated using(private.is_super_admin() or private.has_company_role(company_id,array[''owner'',''admin'',''financeiro'']))',t);
  execute format('create policy rental_insert on public.%I for insert to authenticated with check(private.is_super_admin() or private.has_company_role(company_id,array[''owner'',''admin'',''financeiro'']))',t);
  execute format('create policy rental_update on public.%I for update to authenticated using(private.is_super_admin() or private.has_company_role(company_id,array[''owner'',''admin'',''financeiro''])) with check(private.is_super_admin() or private.has_company_role(company_id,array[''owner'',''admin'',''financeiro'']))',t);
  execute format('create trigger validate_rental before insert or update on public.%I for each row execute function private.validate_rental()',t);
  execute format('create trigger touch_updated_at before update on public.%I for each row execute function private.touch_updated_at()',t);
  execute format('create trigger audit_registry after insert or update on public.%I for each row execute function private.audit_registry()',t);
 end loop;
end $$;

create function public.zimob_rental_preview(input jsonb) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare c public.rental_contract; m date; last_day date; due_month date; due_date date;
 days integer; month_days integer; rent numeric; fee numeric; value numeric;
 lines jsonb:='[]'::jsonb; ch public.rental_charge; tenant_total numeric; owner_total numeric; agency_total numeric;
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
   value:=case when ch.prorate then round(ch.amount*days/month_days,2) else ch.amount end;
   lines:=lines||jsonb_build_array(jsonb_build_object('title',ch.title,'amount',value,'debtor',ch.debtor,'creditor',ch.creditor,'basis',case when ch.prorate then days||' / '||month_days||' dias' else 'Valor integral do encargo' end));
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
