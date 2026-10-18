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
  from public.rental_contract c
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


