-- Existing contracts and revisions retain their percentage administration terms.
-- Keep every existing contract constraint, including distinct landlord/tenant IDs.
alter table public.rental_contract
 add column admin_fee_type text not null default 'percentage',
 add column admin_fixed_amount numeric(14,2) not null default 0,
 add column admin_fixed_prorate boolean not null default false,
 add constraint rental_contract_admin_fee_terms check (
  admin_fee_type in ('percentage','fixed') and admin_fixed_amount between 0 and 999999999.99 and
  ((admin_fee_type='fixed' and admin_rate=0) or
   (admin_fee_type='percentage' and admin_fixed_amount=0 and not admin_fixed_prorate))
 );
alter table public.rental_contract_revision
 add column admin_fee_type text not null default 'percentage',
 add column admin_fixed_amount numeric(14,2) not null default 0,
 add column admin_fixed_prorate boolean not null default false,
 add constraint rental_revision_admin_fee_terms check (
  admin_fee_type in ('percentage','fixed') and admin_fixed_amount between 0 and 999999999.99 and
  ((admin_fee_type='fixed' and admin_rate=0) or
   (admin_fee_type='percentage' and admin_fixed_amount=0 and not admin_fixed_prorate))
 );

create or replace function private.rental_terms_at(contract_id uuid,month_date date) returns public.rental_contract
language plpgsql stable security invoker set search_path='' as $$
declare c public.rental_contract; r public.rental_contract_revision;
begin
 select * into c from public.rental_contract where id=contract_id;
 if c.id is null then return null; end if;
 select * into r from public.rental_contract_revision where rental_contract_revision.contract_id=c.id and company_id=c.company_id and effective_month<=month_date order by effective_month desc,revision desc limit 1;
 if r.id is not null then c.rent:=r.rent; c.admin_rate:=r.admin_rate; c.admin_fee_type:=r.admin_fee_type; c.admin_fixed_amount:=r.admin_fixed_amount; c.admin_fixed_prorate:=r.admin_fixed_prorate; c.due_day:=r.due_day; c.due_month_offset:=r.due_month_offset; end if;
 return c;
end $$;

create or replace function public.zimob_amend_rental(input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c public.rental_contract; prior public.rental_contract; r public.rental_contract_revision;
 m date; affected date; new_end date; last_revision integer; last_month date; v_request_id uuid;
 new_rent numeric; new_admin numeric; new_fee_type text; new_fixed numeric; new_fixed_prorate boolean; new_day integer; new_offset integer; kind text; reason text;
begin
 select * into c from public.rental_contract where id=(input->>'contract_id')::uuid for update;
 if c.id is null or auth.uid() is null or not(private.is_super_admin() or private.has_company_role(c.company_id,array['owner','admin','financeiro'])) then raise exception 'Contrato não encontrado ou sem permissão'; end if;
 v_request_id:=(input->>'request_id')::uuid;
 if v_request_id is null then raise exception 'Identificador do pedido obrigatório'; end if;
 select * into r from public.rental_contract_revision where contract_id=c.id and request_id=v_request_id;
 if r.id is not null then
  if r.request is distinct from input then raise exception 'Identificador reutilizado com dados diferentes'; end if;
  return to_jsonb(r);
 end if;
 if c.status<>'active' then raise exception 'Apenas contratos ativos recebem aditivos'; end if;
 select coalesce(max(revision),0),max(effective_month) into last_revision,last_month from public.rental_contract_revision where contract_id=c.id;
 if coalesce((input->>'expected_revision')::integer,-1)<>last_revision then raise exception 'Os dados mudaram. Atualize o histórico antes de confirmar'; end if;
 if coalesce(input->>'effective_month','')!~ '^(19|20|21)[0-9]{2}-(0[1-9]|1[0-2])$' then raise exception 'Competência inválida'; end if;
 m:=((input->>'effective_month')||'-01')::date;
 if m<date_trunc('month',c.start_date)::date or m<last_month then raise exception 'A competência não pode anteceder o início ou a última revisão'; end if;
 kind:=input->>'kind'; reason:=trim(input->>'reason');
 if kind is null or kind not in ('adjustment','amendment','renewal') then raise exception 'Tipo de alteração inválido'; end if;
 if reason is null or length(reason) not between 3 and 2000 then raise exception 'Informe um motivo de 3 a 2000 caracteres'; end if;
 new_end:=nullif(input->>'new_end_date','')::date;
 if kind='renewal' then
  if new_end is null or new_end<=c.end_date or new_end>date '2199-12-31' then raise exception 'A renovação deve prorrogar o término atual'; end if;
 elsif new_end is not null then raise exception 'Use renovação para prorrogar a vigência'; end if;
 if m>coalesce(new_end,c.end_date) then raise exception 'Competência fora da vigência'; end if;
 affected:=m;
 if new_end is not null then affected:=least(m,date_trunc('month',c.end_date+1)::date); end if;
 if exists(select 1 from public.rental_closing where contract_id=c.id and status='closed' and month>=affected) then raise exception 'Há fechamento aprovado no período afetado. Confira e cancele o fechamento antes de alterar'; end if;
 prior:=private.rental_terms_at(c.id,m);
 new_rent:=(input->>'rent')::numeric;new_admin:=(input->>'admin_rate')::numeric;new_day:=(input->>'due_day')::integer;new_offset:=(input->>'due_month_offset')::integer;
 new_fee_type:=coalesce(input->>'admin_fee_type',prior.admin_fee_type);
 new_fixed:=coalesce((input->>'admin_fixed_amount')::numeric,prior.admin_fixed_amount);
 new_fixed_prorate:=coalesce((input->>'admin_fixed_prorate')::boolean,prior.admin_fixed_prorate);
 if new_fee_type not in ('percentage','fixed') or new_fixed is null or new_fixed<0 or new_fixed>999999999.99 or new_fixed<>round(new_fixed,2)
    or (new_fee_type='fixed' and new_admin<>0)
    or (new_fee_type='percentage' and (new_fixed<>0 or new_fixed_prorate)) then raise exception 'Informe termos de administração válidos, com até duas casas decimais'; end if;
 if new_rent is null or new_admin is null or new_day is null or new_offset is null or new_rent<>round(new_rent,2) or new_admin<>round(new_admin,2) then raise exception 'Informe valores e vencimento válidos, com até duas casas decimais'; end if;
 if kind='adjustment' and (new_admin<>prior.admin_rate or new_day<>prior.due_day or new_offset<>prior.due_month_offset or new_fee_type<>prior.admin_fee_type or new_fixed<>prior.admin_fixed_amount or new_fixed_prorate<>prior.admin_fixed_prorate) then raise exception 'Reajuste altera apenas o aluguel; use aditivo para os demais termos'; end if;
 if (new_rent,new_admin,new_day,new_offset,new_fee_type,new_fixed,new_fixed_prorate) is not distinct from (prior.rent,prior.admin_rate,prior.due_day,prior.due_month_offset,prior.admin_fee_type,prior.admin_fixed_amount,prior.admin_fixed_prorate) and new_end is null then raise exception 'Nenhuma alteração informada'; end if;
 insert into public.rental_contract_revision(company_id,contract_id,revision,request_id,kind,effective_month,rent,admin_rate,admin_fee_type,admin_fixed_amount,admin_fixed_prorate,due_day,due_month_offset,previous_terms,new_end_date,reason,request,created_by,author_name)
 values(c.company_id,c.id,last_revision+1,v_request_id,kind,m,new_rent,new_admin,new_fee_type,new_fixed,new_fixed_prorate,new_day,new_offset,jsonb_build_object('rent',prior.rent,'admin_rate',prior.admin_rate,'admin_fee_type',prior.admin_fee_type,'admin_fixed_amount',prior.admin_fixed_amount,'admin_fixed_prorate',prior.admin_fixed_prorate,'due_day',prior.due_day,'due_month_offset',prior.due_month_offset,'end_date',c.end_date),new_end,reason,input,auth.uid(),coalesce((select max(nullif(trim(nome),'')) from public.company_user where company_id=c.company_id and user_id=auth.uid()),auth.jwt()->>'email','Administrador')) returning * into r;
 update public.rental_contract set end_date=coalesce(new_end,end_date) where id=c.id;
 return to_jsonb(r);
end $$;

create or replace function private.rental_preview_before_repair(input jsonb) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare c public.rental_contract; m date; last_day date; due_month date; due_date date;
 days integer; month_days integer; rent numeric; fee numeric; value numeric;
 lines jsonb:='[]'::jsonb; ch public.rental_charge; ex public.rental_charge_exception; tenant_total numeric; owner_total numeric; agency_total numeric;
begin
 if coalesce(input->>'month','') !~ '^[12][0-9]{3}-(0[1-9]|1[0-2])$' then raise exception 'Informe uma competência válida (AAAA-MM)'; end if;
 m:=((input->>'month')||'-01')::date;
 if m<date '1900-01-01' or m>date '2199-12-01' then raise exception 'Competência fora do intervalo permitido'; end if;
 c:=private.rental_terms_at((input->>'contract_id')::uuid,m);
 if c.id is null then raise exception 'Contrato não encontrado'; end if;
 last_day:=(m+interval '1 month'-interval '1 day')::date;
 month_days:=extract(day from last_day)::integer;
 days:=greatest(0,least(last_day,c.end_date,coalesce(c.termination_date,c.end_date))-greatest(m,c.start_date)+1);
 due_month:=(m+make_interval(months=>c.due_month_offset))::date;
 due_date:=due_month+least(c.due_day,extract(day from due_month+interval '1 month'-interval '1 day')::integer)-1;
 if days>0 then
  rent:=case when c.proration='actual_days' then round(c.rent*days/month_days,2) else c.rent end;
  fee:=case when c.admin_fee_type='fixed' then case when c.admin_fixed_prorate then round(c.admin_fixed_amount*days/month_days,2) else c.admin_fixed_amount end else round(rent*c.admin_rate/100,2) end;
  lines:=jsonb_build_array(jsonb_build_object('title','Aluguel','amount',rent,'debtor','tenant','creditor','landlord','basis',case when c.proration='actual_days' then days||' / '||month_days||' dias' else 'Mês integral' end),jsonb_build_object('title','Administração','amount',fee,'debtor','landlord','creditor','agency','basis',case when c.admin_fee_type='fixed' then case when c.admin_fixed_prorate then 'Valor fixo proporcional: '||days||' / '||month_days||' dias' else 'Valor fixo integral por competência' end else c.admin_rate||'% sobre o aluguel calculado' end));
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
