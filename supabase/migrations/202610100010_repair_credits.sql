-- Extend the existing private, versioned document workflow to maintenance.
alter table public.rental_document add column occurrence_id uuid;
alter table public.rental_document add constraint rental_document_occurrence_fk foreign key(company_id,occurrence_id) references public.rental_occurrence(company_id,id);
alter table public.rental_document add constraint rental_document_company_id_unique unique(company_id,id);
do $$ declare constraint_name text; begin
 select conname into constraint_name from pg_constraint where conrelid='public.rental_document'::regclass and contype='c' and pg_get_constraintdef(oid) like '%num_nonnulls%';
 if constraint_name is null then raise exception 'Contrainte de vínculo de documento não encontrada'; end if;
 execute format('alter table public.rental_document drop constraint %I',constraint_name);
end $$;
alter table public.rental_document add constraint rental_document_subject check(num_nonnulls(person_id,property_id,occurrence_id)=1);
create index rental_document_occurrence on public.rental_document(company_id,occurrence_id,created_at desc);
create or replace function private.validate_private_registry() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if TG_OP='UPDATE' and (to_jsonb(new)-array['archived','updated_at','status']) is distinct from (to_jsonb(old)-array['archived','updated_at','status']) then
  raise exception 'Dados imutáveis. Arquive o registro e cadastre uma nova versão';
 end if;
 if TG_OP='INSERT' and new.person_id is not null and not exists(select 1 from public.person where id=new.person_id and company_id=new.company_id and not archived) then
  raise exception 'Pessoa ativa não encontrada nesta imobiliária';
 end if;
 if TG_TABLE_NAME='person_bank_account' then
  new.holder_document:=upper(regexp_replace(new.holder_document,'[. /-]','','g'));
 else
  if TG_OP='INSERT' then
   if new.occurrence_id is not null and not exists(select 1 from public.rental_occurrence where id=new.occurrence_id and company_id=new.company_id) then raise exception 'Ocorrência não encontrada nesta imobiliária'; end if;
   new.object_path:=new.company_id::text||'/'||new.id::text||'/file';
   if new.status<>'pending' then raise exception 'O envio deve começar pendente'; end if;
  else
   if old.status='ready' and new.status<>'ready' then raise exception 'Envio já concluído'; end if;
   if new.status='ready' and old.status='pending' and not exists(select 1 from storage.objects where bucket_id='rental-documents' and name=new.object_path) then raise exception 'O arquivo ainda não foi recebido'; end if;
  end if;
 end if;
 return new;
end $$;

create table public.rental_repair_credit (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.company(id) on delete cascade,
 contract_id uuid not null,
 occurrence_id uuid not null,
 document_id uuid not null,
 month date not null check(month between date '1900-01-01' and date '2199-12-01' and extract(day from month)=1),
 amount numeric(14,2) not null check(amount>0 and amount<=999999999.99),
 debtor text not null check(debtor in ('landlord','agency')),
 reason text not null check(length(trim(reason)) between 3 and 1000),
 status text not null default 'active' check(status in ('active','cancelled')),
 approval_snapshot jsonb not null check(jsonb_typeof(approval_snapshot)='object'),
 created_by uuid not null,
 created_at timestamptz not null default clock_timestamp(),
 cancelled_by uuid,
 cancelled_at timestamptz,
 cancellation_reason text,
 foreign key(company_id,contract_id) references public.rental_contract(company_id,id),
 foreign key(company_id,occurrence_id) references public.rental_occurrence(company_id,id),
 foreign key(company_id,document_id) references public.rental_document(company_id,id),
 check((status='active' and cancelled_by is null and cancelled_at is null and cancellation_reason is null)
 or (status='cancelled' and cancelled_by is not null and cancelled_at is not null and cancellation_reason is not null and length(trim(cancellation_reason)) between 3 and 1000))
);
create unique index rental_repair_credit_current on public.rental_repair_credit(occurrence_id) where status='active';
create index rental_repair_credit_month on public.rental_repair_credit(company_id,contract_id,month);
alter table public.rental_repair_credit enable row level security;
revoke all on public.rental_repair_credit from anon,authenticated;
grant select on public.rental_repair_credit to authenticated;
create policy rental_repair_credit_read on public.rental_repair_credit for select to authenticated using(private.is_super_admin() or private.has_company_role(company_id,array['owner','admin','financeiro']));
create trigger audit_registry after insert or update on public.rental_repair_credit for each row execute function private.audit_registry();
create function private.guard_repair_credit() returns trigger language plpgsql set search_path='' as $$
begin
 if old.status<>'active' or new.status<>'cancelled' or
 (to_jsonb(new)-array['status','cancelled_by','cancelled_at','cancellation_reason']) is distinct from
 (to_jsonb(old)-array['status','cancelled_by','cancelled_at','cancellation_reason']) then raise exception 'Crédito imutável; cancele com justificativa para corrigir'; end if;
 return new;
end $$;
create trigger guard_repair_credit before update on public.rental_repair_credit for each row execute function private.guard_repair_credit();

-- Preserve the current charge/exception calculator privately and add approved credits.
alter function public.zimob_rental_preview(jsonb) rename to rental_preview_before_repair;
alter function public.rental_preview_before_repair(jsonb) set schema private;
revoke all on function private.rental_preview_before_repair(jsonb) from public,anon;
grant execute on function private.rental_preview_before_repair(jsonb) to authenticated;
create function public.zimob_rental_preview(input jsonb) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare result jsonb; lines jsonb; item public.rental_repair_credit; tenant_total numeric; owner_total numeric; agency_total numeric;
begin
 result:=private.rental_preview_before_repair(input);lines:=result->'lines';
 if (result->>'days')::integer>0 then
  for item in select * from public.rental_repair_credit where contract_id=(input->>'contract_id')::uuid and month=((input->>'month')||'-01')::date and status='active' order by created_at,id loop
   lines:=lines||jsonb_build_array(jsonb_build_object('title','Crédito de reparo','amount',item.amount,'debtor',item.debtor,'creditor','tenant','basis',item.reason,'credit_id',item.id,'occurrence_id',item.occurrence_id,'document_id',item.document_id));
  end loop;
 end if;
 select coalesce(sum(case when l->>'debtor'='tenant' then (l->>'amount')::numeric else 0 end-case when l->>'creditor'='tenant' then (l->>'amount')::numeric else 0 end),0),
 coalesce(sum(case when l->>'creditor'='landlord' then (l->>'amount')::numeric else 0 end-case when l->>'debtor'='landlord' then (l->>'amount')::numeric else 0 end),0),
 coalesce(sum(case when l->>'creditor'='agency' then (l->>'amount')::numeric else 0 end-case when l->>'debtor'='agency' then (l->>'amount')::numeric else 0 end),0)
 into tenant_total,owner_total,agency_total from jsonb_array_elements(lines) l;
 return result||jsonb_build_object('lines',lines,'tenant_total',tenant_total,'owner_total',owner_total,'agency_total',agency_total);
end $$;
revoke all on function public.zimob_rental_preview(jsonb) from public,anon;
grant execute on function public.zimob_rental_preview(jsonb) to authenticated;

create function public.zimob_create_repair_credit(input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare o public.rental_occurrence; c public.rental_contract; doc public.rental_document; item public.rental_repair_credit;
 month_date date; amount numeric:=(input->>'amount')::numeric; v_reason text:=trim(input->>'reason'); preview jsonb;
begin
 if auth.uid() is null then raise exception 'Sem permissão'; end if;
 select * into o from public.rental_occurrence where id=(input->>'occurrence_id')::uuid;
 if o.id is null or not(private.is_super_admin() or private.has_company_role(o.company_id,array['owner','admin','financeiro'])) then raise exception 'Ocorrência não encontrada ou sem permissão'; end if;
 select * into c from public.rental_contract where id=o.contract_id and company_id=o.company_id for update;
 select * into o from public.rental_occurrence where id=o.id for update;
 if coalesce(input->>'month','') !~ '^[12][0-9]{3}-(0[1-9]|1[0-2])$' then raise exception 'Informe uma competência válida'; end if;
 month_date:=((input->>'month')||'-01')::date;
 if amount is null or amount<=0 or amount>999999999.99 or amount<>round(amount,2) then raise exception 'Informe um valor positivo com até dois centavos decimais'; end if;
 if v_reason is null or length(v_reason) not between 3 and 1000 then raise exception 'Informe justificativa de 3 a 1000 caracteres'; end if;
 if input->'paid_by_tenant' is distinct from 'true'::jsonb then raise exception 'Confirme que o reparo foi pago pelo inquilino'; end if;
 select * into item from public.rental_repair_credit where occurrence_id=o.id and status='active';
 if item.id is not null then
  if item.month=month_date and item.amount=amount and item.document_id=(input->>'document_id')::uuid and item.reason=v_reason then return to_jsonb(item); end if;
  raise exception 'Esta ocorrência já possui crédito vigente. Consulte ou cancele o registro anterior';
 end if;
 if exists(select 1 from public.rental_closing where contract_id=c.id and month=month_date and status='closed') then raise exception 'Competência fechada. Revise o fechamento ou escolha outro mês'; end if;
 if input->>'expected' is null or (input->>'expected')::timestamptz<>o.updated_at then raise exception 'Ocorrência atualizada. Reabra e confira a aprovação'; end if;
 if o.status<>'completed' or o.approved_by is null then raise exception 'A ocorrência precisa estar concluída e ter orçamento aprovado'; end if;
 if o.cost_party not in ('landlord','agency') or o.cost_party is null then raise exception 'O custo deve ser assumido pelo proprietário ou imobiliária'; end if;
 if amount>o.estimated_cost then raise exception 'O crédito não pode exceder o orçamento aprovado'; end if;
 preview:=public.zimob_rental_preview(jsonb_build_object('contract_id',c.id,'month',input->>'month'));
 if c.status='draft' or (preview->>'days')::integer<=0 then raise exception 'Competência fora do período do contrato'; end if;
 select * into doc from public.rental_document where id=(input->>'document_id')::uuid and company_id=o.company_id and occurrence_id=o.id and status='ready' and not archived for share;
 if doc.id is null then raise exception 'Selecione um comprovante recebido e ativo desta ocorrência'; end if;
 insert into public.rental_repair_credit(company_id,contract_id,occurrence_id,document_id,month,amount,debtor,reason,approval_snapshot,created_by)
 values(o.company_id,c.id,o.id,doc.id,month_date,amount,o.cost_party,v_reason,jsonb_build_object('occurrence',to_jsonb(o),'document',to_jsonb(doc),'paid_by','tenant'),auth.uid()) returning * into item;
 insert into public.rental_occurrence_event(company_id,occurrence_id,kind,body,actor_id,actor_name)
 values(o.company_id,o.id,'message','Crédito de reparo registrado: '||amount||' em '||(input->>'month')||'. '||v_reason,auth.uid(),coalesce(auth.jwt()->>'email','Administrador'));
 return to_jsonb(item);
end $$;

create function public.zimob_cancel_repair_credit(input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare item public.rental_repair_credit; v_reason text:=trim(input->>'reason');
begin
 select * into item from public.rental_repair_credit where id=(input->>'id')::uuid;
 if item.id is null or auth.uid() is null or not(private.is_super_admin() or private.has_company_role(item.company_id,array['owner','admin','financeiro'])) then raise exception 'Crédito não encontrado ou sem permissão'; end if;
 if v_reason is null or length(v_reason) not between 3 and 1000 then raise exception 'Informe motivo de 3 a 1000 caracteres'; end if;
 perform 1 from public.rental_contract where id=item.contract_id for update;
 select * into item from public.rental_repair_credit where id=item.id for update;
 if item.status='cancelled' then return to_jsonb(item); end if;
 if exists(select 1 from public.rental_closing where contract_id=item.contract_id and month=item.month and status='closed') then raise exception 'Competência fechada. Revise o fechamento antes de cancelar o crédito'; end if;
 update public.rental_repair_credit set status='cancelled',cancelled_by=auth.uid(),cancelled_at=clock_timestamp(),cancellation_reason=v_reason where id=item.id returning * into item;
 insert into public.rental_occurrence_event(company_id,occurrence_id,kind,body,actor_id,actor_name)
 values(item.company_id,item.occurrence_id,'message','Crédito de reparo cancelado: '||item.amount||' em '||to_char(item.month,'YYYY-MM')||'. '||v_reason,auth.uid(),coalesce(auth.jwt()->>'email','Administrador'));
 return to_jsonb(item);
end $$;
revoke all on function public.zimob_create_repair_credit(jsonb),public.zimob_cancel_repair_credit(jsonb) from public,anon;
grant execute on function public.zimob_create_repair_credit(jsonb),public.zimob_cancel_repair_credit(jsonb) to authenticated;

