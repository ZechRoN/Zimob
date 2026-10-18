create table public.rental_guarantee (
 id uuid primary key,
 company_id uuid not null references public.company(id) on delete cascade,
 contract_id uuid not null,
 revision integer not null check(revision>0),
 kind text not null check(kind in ('none','guarantor','insurance','deposit','other')),
 party_name text check(length(party_name)<=200),
 reference text check(length(reference)<=100),
 expires_on date check(expires_on between date '1900-01-01' and date '2199-12-31'),
 amount numeric(14,2) check(amount>=0),
 notes text not null default '' check(length(notes)<=2000),
 reason text not null check(length(trim(reason)) between 3 and 1000),
 created_by uuid not null,
 created_at timestamptz not null default clock_timestamp(),
 request_payload jsonb not null,
 foreign key(company_id,contract_id) references public.rental_contract(company_id,id),
 unique(contract_id,revision),
 check(kind not in ('guarantor','insurance') or (party_name is not null and length(trim(party_name))>0)),
 check(kind<>'deposit' or (amount is not null and amount>0))
);
create index rental_guarantee_list on public.rental_guarantee(company_id,contract_id,revision desc);
alter table public.rental_guarantee enable row level security;
revoke all on public.rental_guarantee from anon,authenticated;
grant select on public.rental_guarantee to authenticated;
create policy rental_guarantee_read on public.rental_guarantee for select to authenticated
 using(private.is_super_admin() or private.has_company_role(company_id,array['owner','admin','financeiro']));
create trigger audit_registry after insert on public.rental_guarantee for each row execute function private.audit_registry();

create function public.zimob_save_rental_guarantee(input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c public.rental_contract; existing public.rental_guarantee; result public.rental_guarantee;
 current_revision integer; kind_name text:=input->>'kind'; party text:=nullif(trim(input->>'party_name'),'');
 reference_text text:=nullif(trim(input->>'reference'),''); note text:=trim(coalesce(input->>'notes',''));
 reason_text text:=trim(coalesce(input->>'reason','')); value numeric:=nullif(input->>'amount','')::numeric;
 expiry date:=nullif(input->>'expires_on','')::date;
begin
 select * into c from public.rental_contract where id=(input->>'contract_id')::uuid for update;
 if auth.uid() is null or c.id is null or not(private.is_super_admin() or private.has_company_role(c.company_id,array['owner','admin','financeiro'])) then raise exception 'Contrato não encontrado ou sem permissão'; end if;
 select * into existing from public.rental_guarantee where id=(input->>'id')::uuid;
 if existing.id is not null then
  if existing.company_id=c.company_id and existing.contract_id=c.id and existing.request_payload=input then return to_jsonb(existing); end if;
  raise exception 'Identificador já utilizado com outros dados';
 end if;
 if c.status='ended' then raise exception 'Contrato encerrado: consulte o histórico de garantias'; end if;
 if input->>'id' is null then raise exception 'Identificador obrigatório'; end if;
 if kind_name is null or kind_name not in ('none','guarantor','insurance','deposit','other') then raise exception 'Tipo de garantia inválido'; end if;
 if length(reason_text) not between 3 and 1000 or length(note)>2000 or coalesce(length(party),0)>200 or coalesce(length(reference_text),0)>100 then raise exception 'Confira justificativa e limites dos campos'; end if;
 if kind_name in ('guarantor','insurance') and party is null then raise exception 'Informe o fiador ou a seguradora'; end if;
 if value is not null and (value<0 or value<>round(value,2) or value>999999999999.99) then raise exception 'Valor inválido: use até duas casas decimais'; end if;
 if kind_name='deposit' and (value is null or value<=0) then raise exception 'Informe valor positivo da caução'; end if;
 if expiry is not null and (expiry<date '1900-01-01' or expiry>date '2199-12-31') then raise exception 'Data de validade inválida'; end if;
 select coalesce(max(revision),0) into current_revision from public.rental_guarantee where contract_id=c.id;
 if input->>'expected' is null or (input->>'expected')::integer<>current_revision then raise exception 'Garantia atualizada por outra pessoa. Confira o histórico novamente'; end if;
 if kind_name='none' then party:=null; reference_text:=null; expiry:=null; value:=null; end if;
 insert into public.rental_guarantee(id,company_id,contract_id,revision,kind,party_name,reference,expires_on,amount,notes,reason,created_by,request_payload)
 values((input->>'id')::uuid,c.company_id,c.id,current_revision+1,kind_name,party,reference_text,expiry,value,note,reason_text,auth.uid(),input) returning * into result;
 return to_jsonb(result);
end $$;
revoke all on function public.zimob_save_rental_guarantee(jsonb) from public,anon;
grant execute on function public.zimob_save_rental_guarantee(jsonb) to authenticated;
