create table public.owner_portal_read (
 company_id uuid not null,
 occurrence_id uuid not null,
 user_id uuid not null references auth.users(id),
 view_mode text not null check(view_mode in ('owner','staff')),
 read_at timestamptz not null,
 message_id uuid not null,
 primary key(occurrence_id,user_id,view_mode),
 foreign key(company_id,occurrence_id) references public.rental_occurrence(company_id,id) on delete cascade
);
alter table public.owner_portal_read enable row level security;
revoke all on public.owner_portal_read from public,anon,authenticated;

create function public.zimob_portal_inbox(input jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare mode text:=coalesce(input->>'mode','owner'); cid uuid:=(input->>'company_id')::uuid; page_number integer:=coalesce((input->>'page')::integer,0); result jsonb;
begin
 if auth.uid() is null or mode not in ('owner','staff') then raise exception 'Sem permissão'; end if;
 if mode='staff' and (cid is null or not(private.is_super_admin() or private.has_company_role(cid,array['owner','admin','financeiro']))) then raise exception 'Sem permissão para os avisos desta imobiliária'; end if;
 if page_number<0 or page_number>499 then raise exception 'Página inválida'; end if;
 with visible as (
  select o.id,o.title,o.contract_id,c.code,m.id as message_id,m.created_at
  from public.rental_occurrence o join public.rental_contract c on c.id=o.contract_id and c.company_id=o.company_id
  join public.owner_portal_message m on m.occurrence_id=o.id and m.company_id=o.company_id
  left join public.owner_portal_read r on r.occurrence_id=o.id and r.user_id=auth.uid() and r.view_mode=mode
  where (case when mode='staff' then o.company_id=cid else private.owner_portal_contract_access(o.contract_id) end)
   and m.sender=case when mode='staff' then 'landlord' else 'agency' end
   and (r.occurrence_id is null or (m.created_at,m.id)>(r.read_at,r.message_id))
 ), grouped as (
  select id,title,contract_id,code,count(*) as unread_count,max(created_at) as latest_at,(array_agg(message_id order by created_at desc,message_id desc))[1] as latest_message_id from visible group by id,title,contract_id,code
 ) select jsonb_build_object('count',(select count(*) from grouped),'total_unread',coalesce((select sum(unread_count) from grouped),0),'rows',coalesce((select jsonb_agg(to_jsonb(g) order by latest_at desc,id) from (select * from grouped order by latest_at desc,id limit 10 offset page_number*10) g),'[]'::jsonb)) into result;
 return result;
end $$;

create function public.zimob_portal_read(input jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare mode text:=coalesce(input->>'mode','owner'); o public.rental_occurrence; m public.owner_portal_message;
begin
 if auth.uid() is null or mode not in ('owner','staff') then raise exception 'Sem permissão'; end if;
 select * into o from public.rental_occurrence where id=(input->>'id')::uuid;
 if o.id is null or not coalesce((case when mode='staff' then o.company_id=(input->>'company_id')::uuid and (private.is_super_admin() or private.has_company_role(o.company_id,array['owner','admin','financeiro'])) else private.owner_portal_contract_access(o.contract_id) end),false) then raise exception 'Sem permissão para este aviso'; end if;
 select * into m from public.owner_portal_message where id=(input->>'message_id')::uuid and occurrence_id=o.id and company_id=o.company_id and sender=case when mode='staff' then 'landlord' else 'agency' end;
 if m.id is null then raise exception 'Mensagem não encontrada para conferência'; end if;
 insert into public.owner_portal_read(company_id,occurrence_id,user_id,view_mode,read_at,message_id) values(o.company_id,o.id,auth.uid(),mode,m.created_at,m.id)
 on conflict(occurrence_id,user_id,view_mode) do update set read_at=excluded.read_at,message_id=excluded.message_id
 where (owner_portal_read.read_at,owner_portal_read.message_id)<(excluded.read_at,excluded.message_id);
 return jsonb_build_object('id',o.id);
end $$;
revoke all on function public.zimob_portal_inbox(jsonb),public.zimob_portal_read(jsonb) from public,anon;
grant execute on function public.zimob_portal_inbox(jsonb),public.zimob_portal_read(jsonb) to authenticated;
