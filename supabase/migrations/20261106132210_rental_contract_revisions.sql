create table public.rental_contract_revision (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.company(id) on delete cascade,
 contract_id uuid not null,
 revision integer not null check(revision>0),
 request_id uuid not null,
 kind text not null check(kind in ('adjustment','amendment','renewal')),
 effective_month date not null check(effective_month between date '1900-01-01' and date '2199-12-01' and extract(day from effective_month)=1),
 rent numeric(14,2) not null check(rent>0 and rent<=999999999.99),
 admin_rate numeric(5,2) not null check(admin_rate between 0 and 100),
 due_day integer not null check(due_day between 1 and 31),
 due_month_offset integer not null check(due_month_offset in (0,1)),
 previous_terms jsonb not null,
 new_end_date date check(new_end_date between date '1900-01-01' and date '2199-12-31'),
 reason text not null check(length(trim(reason)) between 3 and 2000),
 request jsonb not null,
 created_by uuid not null references auth.users(id),
 author_name text not null,
 created_at timestamptz not null default now(),
 foreign key(company_id,contract_id) references public.rental_contract(company_id,id) on delete cascade,
 unique(contract_id,revision),unique(contract_id,request_id)
);
create index rental_revision_effective on public.rental_contract_revision(company_id,contract_id,effective_month desc,revision desc);
alter table public.rental_contract_revision enable row level security;
revoke all on public.rental_contract_revision from public,anon,authenticated;
grant select on public.rental_contract_revision to authenticated;
create policy rental_revision_read on public.rental_contract_revision for select to authenticated
 using(private.is_super_admin() or private.has_company_role(company_id,array['owner','admin','financeiro']));
create trigger audit_registry after insert on public.rental_contract_revision for each row execute function private.audit_registry();

create function private.rental_terms_at(contract_id uuid,month_date date) returns public.rental_contract
language plpgsql stable security invoker set search_path='' as $$
declare c public.rental_contract; r public.rental_contract_revision;
begin
 select * into c from public.rental_contract where id=contract_id;
 if c.id is null then return null; end if;
 select * into r from public.rental_contract_revision where rental_contract_revision.contract_id=c.id and company_id=c.company_id and effective_month<=month_date order by effective_month desc,revision desc limit 1;
 if r.id is not null then c.rent:=r.rent; c.admin_rate:=r.admin_rate; c.due_day:=r.due_day; c.due_month_offset:=r.due_month_offset; end if;
 return c;
end $$;
revoke all on function private.rental_terms_at(uuid,date) from public,anon;
grant execute on function private.rental_terms_at(uuid,date) to authenticated;

create function public.zimob_amend_rental(input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c public.rental_contract; prior public.rental_contract; r public.rental_contract_revision;
 m date; affected date; new_end date; last_revision integer; last_month date; v_request_id uuid;
 new_rent numeric; new_admin numeric; new_day integer; new_offset integer; kind text; reason text;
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
 if new_rent is null or new_admin is null or new_day is null or new_offset is null or new_rent<>round(new_rent,2) or new_admin<>round(new_admin,2) then raise exception 'Informe valores e vencimento válidos, com até duas casas decimais'; end if;
 if kind='adjustment' and (new_admin<>prior.admin_rate or new_day<>prior.due_day or new_offset<>prior.due_month_offset) then raise exception 'Reajuste altera apenas o aluguel; use aditivo para os demais termos'; end if;
 if (new_rent,new_admin,new_day,new_offset) is not distinct from (prior.rent,prior.admin_rate,prior.due_day,prior.due_month_offset) and new_end is null then raise exception 'Nenhuma alteração informada'; end if;
 insert into public.rental_contract_revision(company_id,contract_id,revision,request_id,kind,effective_month,rent,admin_rate,due_day,due_month_offset,previous_terms,new_end_date,reason,request,created_by,author_name)
 values(c.company_id,c.id,last_revision+1,v_request_id,kind,m,new_rent,new_admin,new_day,new_offset,jsonb_build_object('rent',prior.rent,'admin_rate',prior.admin_rate,'due_day',prior.due_day,'due_month_offset',prior.due_month_offset,'end_date',c.end_date),new_end,reason,input,auth.uid(),coalesce((select max(nullif(trim(nome),'')) from public.company_user where company_id=c.company_id and user_id=auth.uid()),auth.jwt()->>'email','Administrador')) returning * into r;
 update public.rental_contract set end_date=coalesce(new_end,end_date) where id=c.id;
 return to_jsonb(r);
end $$;
revoke all on function public.zimob_amend_rental(jsonb) from public,anon;
grant execute on function public.zimob_amend_rental(jsonb) to authenticated;

-- Serialize reservations of one property and reject conflicting activation/renewal.
create function private.rental_period_guard() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.status='active' and (old.status is distinct from new.status or old.end_date is distinct from new.end_date) then
  perform 1 from public.property where id=new.property_id and company_id=new.company_id for update;
  if exists(select 1 from public.rental_contract c where c.id<>new.id and c.company_id=new.company_id and c.property_id=new.property_id and c.status in ('active','ended') and daterange(c.start_date,coalesce(c.termination_date,c.end_date),'[]') && daterange(new.start_date,new.end_date,'[]')) then
   raise exception 'Já existe contrato do imóvel com período sobreposto';
  end if;
 end if;
 return new;
end $$;
revoke all on function private.rental_period_guard() from public,anon,authenticated;
create trigger rental_period_guard before update on public.rental_contract for each row execute function private.rental_period_guard();
create or replace function private.validate_rental() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if TG_OP='UPDATE' and (new.id<>old.id or new.company_id<>old.company_id or new.created_at<>old.created_at) then raise exception 'Identidade imutável'; end if;
 if TG_TABLE_NAME='rental_contract' then
  new.code:=trim(new.code);
  if TG_OP='INSERT' and new.status<>'draft' then raise exception 'Crie o contrato como rascunho'; end if;
  if TG_OP='UPDATE' then
   if old.status<>'draft' and (to_jsonb(new)-array['status','termination_date','updated_at']) is distinct from (to_jsonb(old)-array['status','termination_date','updated_at']) and not (old.status='active' and new.end_date>old.end_date and (to_jsonb(new)-array['end_date','updated_at']) is not distinct from (to_jsonb(old)-array['end_date','updated_at']) and exists(select 1 from public.rental_contract_revision r where r.contract_id=old.id and r.company_id=old.company_id and r.new_end_date=new.end_date and r.revision=(select max(rr.revision) from public.rental_contract_revision rr where rr.contract_id=old.id))) then raise exception 'Os termos de um contrato ativado são imutáveis'; end if;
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
create or replace function public.zimob_rental_review(input jsonb) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare c public.rental_contract; result jsonb; property_info jsonb; landlord_info jsonb; tenant_info jsonb;
begin
 result:=public.zimob_rental_preview(input); c:=private.rental_terms_at((input->>'contract_id')::uuid,((result->>'month')||'-01')::date);
 if c.id is null then raise exception 'Contrato não encontrado'; end if;
 result:=public.zimob_rental_preview(input);
 select jsonb_build_object('id',id,'title',title) into property_info from public.property where id=c.property_id and company_id=c.company_id;
 select jsonb_build_object('id',id,'name',name) into landlord_info from public.person where id=c.landlord_id and company_id=c.company_id;
 select jsonb_build_object('id',id,'name',name) into tenant_info from public.person where id=c.tenant_id and company_id=c.company_id;
 return jsonb_build_object('contract',to_jsonb(c),'property',property_info,'landlord',landlord_info,'tenant',tenant_info,'preview',result);
end $$;
create or replace function public.zimob_pending_rental_closings(input jsonb) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare cid uuid; first_day date; last_day date; page_number integer; result jsonb;
begin
 cid:=(input->>'company_id')::uuid;
 if cid is null or not (private.is_super_admin() or private.has_company_role(cid,array['owner','admin','financeiro'])) then raise exception 'Sem permissão para consultar esta imobiliária'; end if;
 if coalesce(input->>'month','') !~ '^(19|20|21)[0-9]{2}-(0[1-9]|1[0-2])$' then raise exception 'Informe uma competência válida'; end if;
 if coalesce(input->>'page','0') !~ '^[0-9]{1,6}$' then raise exception 'Informe uma página válida'; end if;
 page_number:=coalesce(input->>'page','0')::integer;
 if page_number>100000 then raise exception 'Informe uma página válida'; end if;
 if coalesce(input->>'status','') not in ('','active','ended') then raise exception 'Informe uma situação válida'; end if;
 first_day:=((input->>'month')||'-01')::date;
 last_day:=(first_day+interval '1 month'-interval '1 day')::date;
 with eligible as materialized (
  select c.*,p.title as property_title,l.name as landlord_name,t.name as tenant_name
  from public.rental_contract original cross join lateral private.rental_terms_at(original.id,first_day) c
  left join public.property p on p.company_id=c.company_id and p.id=c.property_id
  left join public.person l on l.company_id=c.company_id and l.id=c.landlord_id
  left join public.person t on t.company_id=c.company_id and t.id=c.tenant_id
  where c.company_id=cid and c.status in ('active','ended')
   and (coalesce(input->>'code','')='' or c.code=input->>'code')
   and (coalesce(input->>'status','')='' or c.status=input->>'status')
   and c.start_date<=last_day and coalesce(c.termination_date,c.end_date)>=first_day
   and not exists(select 1 from public.rental_closing f where f.company_id=c.company_id and f.contract_id=c.id and f.month=first_day and f.status='closed')
 ), paged as (select * from eligible order by code,id limit 20 offset page_number*20)
 select jsonb_build_object('count',(select count(*) from eligible),'rows',coalesce((select jsonb_agg(to_jsonb(paged) order by code,id) from paged),'[]'::jsonb)) into result;
 return result;
end $$;
revoke all on function public.zimob_pending_rental_closings(jsonb) from public,anon;
grant execute on function public.zimob_pending_rental_closings(jsonb) to authenticated;



create or replace function public.zimob_owner_portal(input jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare kind text:=coalesce(input->>'kind','properties'); page_number integer:=coalesce((input->>'page')::integer,0); result jsonb; search_text text:=lower(trim(coalesce(input->>'search',''))); status_filter text:=coalesce(input->>'filter','all');
begin
 if auth.uid() is null then raise exception 'Entre na sua conta para acessar o portal'; end if;
 if kind not in ('properties','contracts','occurrences') or page_number<0 or page_number>499 or length(search_text)>120 or status_filter not in ('all','open','completed','overdue') or (kind<>'occurrences' and status_filter<>'all') then raise exception 'Consulta inválida'; end if;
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
  select c.id,jsonb_build_object('id',c.id,'company',co.name,'title',p.title,'code',c.code,'status',c.status,'start_date',c.start_date,'end_date',c.end_date,'termination_date',c.termination_date,'rent',(private.rental_terms_at(c.id,date_trunc('month',(now() at time zone 'America/Fortaleza')::date)::date)).rent)
  from contracts c join public.property p on p.id=c.property_id and p.company_id=c.company_id join public.company co on co.id=c.company_id where kind='contracts'
  union all
  select o.id,jsonb_build_object('id',o.id,'company',co.name,'title',o.title,'code',c.code,'status',o.status,'priority',o.priority,'category',o.category,'due_date',o.due_date)
  from public.rental_occurrence o join contracts c on c.id=o.contract_id and c.company_id=o.company_id join public.company co on co.id=o.company_id where kind='occurrences'
 ), filtered as (select * from rows where (search_text='' or position(search_text in lower(concat_ws(' ',data->>'title',data->>'code',data->>'company',data->>'city',data->>'neighborhood')))>0) and (status_filter='all' or (status_filter='open' and data->>'status'<>'completed') or (status_filter='completed' and data->>'status'='completed') or (status_filter='overdue' and data->>'status'<>'completed' and (data->>'due_date')::date < (now() at time zone 'America/Fortaleza')::date))) select jsonb_build_object('count',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(data order by id) from (select * from filtered order by id limit 20 offset page_number*20) r),'[]'::jsonb),'has_access',exists(select 1 from allowed)) into result;
 return result;
end $$;
revoke all on function public.zimob_owner_portal(jsonb) from public,anon;
grant execute on function public.zimob_owner_portal(jsonb) to authenticated;
