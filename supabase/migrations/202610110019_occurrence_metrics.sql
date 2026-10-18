create function public.zimob_occurrence_metrics(input jsonb) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare cid uuid; reference_day date; result jsonb;
begin
 cid:=(input->>'company_id')::uuid;
 if cid is null or not (private.is_super_admin() or private.has_company_role(cid,array['owner','admin','financeiro'])) then raise exception 'Sem permissão para consultar esta imobiliária'; end if;
 if coalesce(input->>'today','') !~ '^(19|20|21)[0-9]{2}-(0[1-9]|1[0-2])-([0-2][0-9]|3[01])$' then raise exception 'Informe uma data de referência válida'; end if;
 reference_day:=(input->>'today')::date;
 select jsonb_build_array(count(*),count(*) filter(where due_date<reference_day),
 count(*) filter(where due_date=reference_day),count(*) filter(where priority='urgent'),
 count(*) filter(where due_date is null),count(*) filter(where due_date>reference_day and due_date<=reference_day+7),
 count(*) filter(where status='waiting_owner'),count(*) filter(where status='waiting_quote'),
 count(*) filter(where status='scheduled'),count(*) filter(where status='working')) into result
 from public.rental_occurrence where company_id=cid and status<>'completed';
 return result;
end $$;
revoke all on function public.zimob_occurrence_metrics(jsonb) from public,anon;
grant execute on function public.zimob_occurrence_metrics(jsonb) to authenticated;
