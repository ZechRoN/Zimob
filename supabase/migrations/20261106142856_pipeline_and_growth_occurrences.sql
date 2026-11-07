-- Preserve all historical statuses and give each operational phase its own value.
alter table public.lead drop constraint lead_status_check;
alter table public.lead add constraint lead_status_check check(status in
 ('novo','em_atendimento','qualificado','visita_marcada','visita_realizada','proposta','negociacao','contrato','fechado','perdido'));

-- Only flags and occurrence metadata leave the database; conversation bodies stay private.
create function public.zimob_growth_occurrences(input jsonb) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare
 cid uuid := (input->>'company_id')::uuid;
 flag text := input->>'kind';
 page_number integer := coalesce((input->>'page')::integer,0);
 result jsonb;
begin
 if auth.uid() is null or cid is null or not(private.is_super_admin() or private.has_company_role(cid,array['owner','admin','financeiro'])) then
  raise exception 'Sem permissão para consultar ocorrências';
 end if;
 if flag is null or flag not in ('unanswered','untreated') or page_number<0 or page_number>100000 then raise exception 'Filtro de ocorrências inválido'; end if;
 with conversations as (
  select company_id,occurrence_id,'owner'::text channel,sender,created_at from public.owner_portal_message where company_id=cid
  union all
  select company_id,occurrence_id,'tenant',sender,created_at from public.tenant_portal_message where company_id=cid
 ), pending as (
  select occurrence_id from conversations group by occurrence_id,channel
  having max(created_at) filter(where sender<>'agency') > coalesce(max(created_at) filter(where sender='agency'),'-infinity'::timestamptz)
 ), actionable as (
  select o.id,o.title,o.created_at,o.updated_at from public.rental_occurrence o
  where o.company_id=cid and o.status<>'completed' and
   case when flag='unanswered' then exists(select 1 from pending p where p.occurrence_id=o.id)
   else not exists(select 1 from conversations m where m.occurrence_id=o.id and m.sender='agency')
    and not exists(select 1 from public.rental_occurrence_event e where e.company_id=cid and e.occurrence_id=o.id
     and e.actor_id is not null and
      ((e.kind='message' and (not(e.changes ? 'checklist_after') or e.changes->'checklist_after'->>'done'='true')) or (e.kind='updated' and exists(
       select 1 from jsonb_each(coalesce(e.changes->'after','{}'::jsonb)) field
       where field.key=any(array['status','executor','due_date','cost_party','estimated_cost','approved_at','completed_at'])
        and field.value is distinct from (e.changes->'before'->field.key)
      ))))
    and not exists(select 1 from public.rental_occurrence_task t where t.company_id=cid and t.occurrence_id=o.id
     and t.done and t.completed_by is not null)
   end
 )
 select jsonb_build_object('count',(select count(*) from actionable),'rows',coalesce(
  (select jsonb_agg(to_jsonb(r) order by r.created_at,r.id) from
   (select * from actionable order by created_at,id limit 20 offset page_number*20) r),'[]'::jsonb)) into result;
 return result;
end $$;
revoke all on function public.zimob_growth_occurrences(jsonb) from public,anon;
grant execute on function public.zimob_growth_occurrences(jsonb) to authenticated;
