-- Staff-only merged timeline. Owner portal continues to read shared messages only.
create function public.zimob_occurrence_timeline(input jsonb) returns jsonb
language plpgsql stable security invoker set search_path='' as $$
declare target public.rental_occurrence; page_number integer:=coalesce((input->>'page')::integer,0); result jsonb;
begin
 select * into target from public.rental_occurrence where id=(input->>'id')::uuid;
 if auth.uid() is null or target.id is null or not(private.is_super_admin() or private.has_company_role(target.company_id,array['owner','admin','financeiro'])) then raise exception 'Sem permissão para este histórico'; end if;
 if page_number<0 or page_number>499 then raise exception 'Página inválida'; end if;
 with timeline as (
  select id,body,created_at,'internal'::text visibility,actor_name sender,changes from public.rental_occurrence_event where company_id=target.company_id and occurrence_id=target.id
  union all
  select id,body,created_at,'shared'::text visibility,case sender when 'agency' then 'Imobiliária' else 'Proprietário' end sender,'{}'::jsonb changes from public.owner_portal_message where company_id=target.company_id and occurrence_id=target.id
 ), paged as (select * from timeline order by created_at desc,id desc limit 20 offset page_number*20)
 select jsonb_build_object('count',(select count(*) from timeline),'rows',coalesce((select jsonb_agg(to_jsonb(p) order by created_at desc,id desc) from paged p),'[]'::jsonb)) into result;
 return result;
end $$;
revoke all on function public.zimob_occurrence_timeline(jsonb) from public,anon;
grant execute on function public.zimob_occurrence_timeline(jsonb) to authenticated;
