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
  select c.id,jsonb_build_object('id',c.id,'company',co.name,'title',p.title,'code',c.code,'status',c.status,'start_date',c.start_date,'end_date',c.end_date,'termination_date',c.termination_date,'rent',c.rent)
  from contracts c join public.property p on p.id=c.property_id and p.company_id=c.company_id join public.company co on co.id=c.company_id where kind='contracts'
  union all
  select o.id,jsonb_build_object('id',o.id,'company',co.name,'title',o.title,'code',c.code,'status',o.status,'priority',o.priority,'category',o.category,'due_date',o.due_date)
  from public.rental_occurrence o join contracts c on c.id=o.contract_id and c.company_id=o.company_id join public.company co on co.id=o.company_id where kind='occurrences'
 ), filtered as (select * from rows where (search_text='' or position(search_text in lower(concat_ws(' ',data->>'title',data->>'code',data->>'company',data->>'city',data->>'neighborhood')))>0) and (status_filter='all' or (status_filter='open' and data->>'status'<>'completed') or (status_filter='completed' and data->>'status'='completed') or (status_filter='overdue' and data->>'status'<>'completed' and (data->>'due_date')::date < (now() at time zone 'America/Fortaleza')::date))) select jsonb_build_object('count',(select count(*) from filtered),'rows',coalesce((select jsonb_agg(data order by id) from (select * from filtered order by id limit 20 offset page_number*20) r),'[]'::jsonb),'has_access',exists(select 1 from allowed)) into result;
 return result;
end $$;
revoke all on function public.zimob_owner_portal(jsonb) from public,anon;
grant execute on function public.zimob_owner_portal(jsonb) to authenticated;
