-- Approved snapshots are separate from recalculable previews.
create table public.rental_closing (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.company(id) on delete cascade,
 contract_id uuid not null,
 month date not null check(extract(day from month)=1),
 revision integer not null check(revision>0),
 status text not null default 'closed' check(status in ('closed','cancelled')),
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object'),
 closed_by uuid not null,
 closed_at timestamptz not null default clock_timestamp(),
 cancelled_by uuid,
 cancelled_at timestamptz,
 cancellation_reason text,
 foreign key(company_id,contract_id) references public.rental_contract(company_id,id),
 unique(contract_id,month,revision),
 check((status='closed' and cancelled_by is null and cancelled_at is null and cancellation_reason is null)
 or (status='cancelled' and cancelled_by is not null and cancelled_at is not null and length(trim(cancellation_reason)) between 3 and 1000 and cancellation_reason is not null))
);
create unique index rental_closing_current on public.rental_closing(contract_id,month) where status='closed';
create index rental_closing_company on public.rental_closing(company_id,contract_id,month);
alter table public.rental_closing enable row level security;
revoke all on public.rental_closing from anon,authenticated;
grant select on public.rental_closing to authenticated;
create policy rental_closing_read on public.rental_closing for select to authenticated using(private.is_super_admin() or private.has_company_role(company_id,array['owner','admin','financeiro']));
create trigger audit_registry after insert or update on public.rental_closing for each row execute function private.audit_registry();

create function private.guard_rental_closing() returns trigger language plpgsql set search_path='' as $$
begin
 if old.status<>'closed' or new.status<>'cancelled' or
 (to_jsonb(new)-array['status','cancelled_by','cancelled_at','cancellation_reason']) is distinct from
 (to_jsonb(old)-array['status','cancelled_by','cancelled_at','cancellation_reason']) then
 raise exception 'Fechamento imutável; somente cancelamento justificado é permitido'; end if;
 return new;
end $$;
create trigger guard_rental_closing before update on public.rental_closing for each row execute function private.guard_rental_closing();

-- Serialize charge/exception writes with closing on their parent contract.
create function private.lock_rental_calculation() returns trigger language plpgsql security invoker set search_path='' as $$
declare target uuid;
begin
 if TG_TABLE_NAME='rental_charge' then target:=new.contract_id;
 else select contract_id into target from public.rental_charge where id=new.charge_id and company_id=new.company_id; end if;
 perform 1 from public.rental_contract where id=target and company_id=new.company_id for update;
 if not found then raise exception 'Contrato não encontrado'; end if;
 return new;
end $$;
create trigger lock_rental_calculation before insert or update on public.rental_charge for each row execute function private.lock_rental_calculation();
create trigger lock_rental_calculation before insert or update on public.rental_charge_exception for each row execute function private.lock_rental_calculation();

create function public.zimob_rental_review(input jsonb) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare c public.rental_contract; result jsonb; property_info jsonb; landlord_info jsonb; tenant_info jsonb;
begin
 select * into c from public.rental_contract where id=(input->>'contract_id')::uuid;
 if c.id is null then raise exception 'Contrato não encontrado'; end if;
 result:=public.zimob_rental_preview(input);
 select jsonb_build_object('id',id,'title',title) into property_info from public.property where id=c.property_id and company_id=c.company_id;
 select jsonb_build_object('id',id,'name',name) into landlord_info from public.person where id=c.landlord_id and company_id=c.company_id;
 select jsonb_build_object('id',id,'name',name) into tenant_info from public.person where id=c.tenant_id and company_id=c.company_id;
 return jsonb_build_object('contract',to_jsonb(c),'property',property_info,'landlord',landlord_info,'tenant',tenant_info,'preview',result);
end $$;

create function public.zimob_close_rental(input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c public.rental_contract; current_review jsonb; existing public.rental_closing; month_date date; next_revision integer;
begin
 select * into c from public.rental_contract where id=(input->>'contract_id')::uuid for update;
 if c.id is null or auth.uid() is null or not(private.is_super_admin() or private.has_company_role(c.company_id,array['owner','admin','financeiro'])) then raise exception 'Contrato não encontrado ou sem permissão'; end if;
 current_review:=public.zimob_rental_review(jsonb_build_object('contract_id',c.id,'month',input->>'month'));
 month_date:=((current_review->'preview'->>'month')||'-01')::date;
 select * into existing from public.rental_closing where contract_id=c.id and month=month_date and status='closed';
 if existing.id is not null then
  if existing.snapshot is not distinct from input->'expected' then return to_jsonb(existing); end if;
  raise exception 'Já existe fechamento vigente nesta competência. Consulte o registro aprovado';
 end if;
 if c.status='draft' then raise exception 'Contrato em rascunho não pode ser fechado'; end if;
 if (current_review->'preview'->>'days')::integer<=0 then raise exception 'Competência fora do período do contrato'; end if;
 if input->'expected' is distinct from current_review then raise exception 'Os dados mudaram. Reabra a conferência antes de confirmar'; end if;
 select coalesce(max(revision),0)+1 into next_revision from public.rental_closing where contract_id=c.id and month=month_date;
 insert into public.rental_closing(company_id,contract_id,month,revision,snapshot,closed_by)
 values(c.company_id,c.id,month_date,next_revision,current_review,auth.uid()) returning * into existing;
 return to_jsonb(existing);
end $$;

create function public.zimob_cancel_rental_closing(input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare item public.rental_closing; reason text:=trim(input->>'reason');
begin
 select * into item from public.rental_closing where id=(input->>'id')::uuid;
 if item.id is null or auth.uid() is null or not(private.is_super_admin() or private.has_company_role(item.company_id,array['owner','admin','financeiro'])) then raise exception 'Fechamento não encontrado ou sem permissão'; end if;
 if reason is null or length(reason) not between 3 and 1000 then raise exception 'Informe um motivo de 3 a 1000 caracteres'; end if;
 perform 1 from public.rental_contract where id=item.contract_id for update;
 select * into item from public.rental_closing where id=item.id for update;
 if item.status='cancelled' then return to_jsonb(item); end if;
 update public.rental_closing set status='cancelled',cancelled_by=auth.uid(),cancelled_at=clock_timestamp(),cancellation_reason=reason where id=item.id returning * into item;
 return to_jsonb(item);
end $$;
revoke all on function public.zimob_rental_review(jsonb),public.zimob_close_rental(jsonb),public.zimob_cancel_rental_closing(jsonb) from public,anon;
grant execute on function public.zimob_rental_review(jsonb),public.zimob_close_rental(jsonb),public.zimob_cancel_rental_closing(jsonb) to authenticated;
