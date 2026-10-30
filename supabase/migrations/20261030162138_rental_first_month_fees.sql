-- Preserve existing contracts: opting into first-month rules is explicit.
alter table public.rental_contract add column letting_rate numeric(5,2) not null default 0 check(letting_rate between 0 and 100);
alter table public.rental_contract add column waive_first_admin boolean not null default false;

alter function public.zimob_rental_preview(jsonb) rename to rental_preview_before_first_fees;
alter function public.rental_preview_before_first_fees(jsonb) set schema private;
revoke all on function private.rental_preview_before_first_fees(jsonb) from public,anon;
grant execute on function private.rental_preview_before_first_fees(jsonb) to authenticated;

create function public.zimob_rental_preview(input jsonb) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare result jsonb; c public.rental_contract; lines jsonb; fee numeric; admin numeric; tenant_total numeric; owner_total numeric; agency_total numeric;
begin
 result:=private.rental_preview_before_first_fees(input);
 select * into c from public.rental_contract where id=(input->>'contract_id')::uuid;
 if c.id is null then raise exception 'Contrato não encontrado'; end if;
 if (result->>'days')::integer<=0 or input->>'month'<>to_char(c.start_date,'YYYY-MM') then return result; end if;
 lines:=result->'lines'; admin:=(result->>'admin_fee')::numeric;
 if c.waive_first_admin then
  admin:=0;
  select coalesce(jsonb_agg(case when ordinality=2 then value||jsonb_build_object('amount',0,'basis','Administração dispensada na primeira competência') else value end order by ordinality),'[]'::jsonb) into lines from jsonb_array_elements(lines) with ordinality;
 end if;
 fee:=round((result->>'rent')::numeric*c.letting_rate/100,2);
 if fee>0 then lines:=lines||jsonb_build_array(jsonb_build_object('title','Taxa de locação','amount',fee,'debtor','landlord','creditor','agency','basis',c.letting_rate||'% sobre o aluguel calculado da primeira competência')); end if;
 select coalesce(sum(case when l->>'debtor'='tenant' then (l->>'amount')::numeric else 0 end-case when l->>'creditor'='tenant' then (l->>'amount')::numeric else 0 end),0),
 coalesce(sum(case when l->>'creditor'='landlord' then (l->>'amount')::numeric else 0 end-case when l->>'debtor'='landlord' then (l->>'amount')::numeric else 0 end),0),
 coalesce(sum(case when l->>'creditor'='agency' then (l->>'amount')::numeric else 0 end-case when l->>'debtor'='agency' then (l->>'amount')::numeric else 0 end),0)
 into tenant_total,owner_total,agency_total from jsonb_array_elements(lines) l;
 return result||jsonb_build_object('lines',lines,'admin_fee',admin,'tenant_total',tenant_total,'owner_total',owner_total,'agency_total',agency_total);
end $$;
revoke all on function public.zimob_rental_preview(jsonb) from public,anon;
grant execute on function public.zimob_rental_preview(jsonb) to authenticated;
