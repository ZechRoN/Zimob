-- A row identifies the contract needing review, never a fabricated guarantee.
create view public.rental_guarantee_missing with (security_invoker=true) as
select c.id,c.company_id,c.id as contract_id,coalesce(g.revision,0) as revision,
 'none'::text as kind,null::text as party_name,null::text as reference,
 null::date as expires_on,null::numeric as amount,
 c.code as contract_code,p.title as property_title,l.name as landlord_name,t.name as tenant_name
from public.rental_contract c
left join lateral (select latest.revision,latest.kind from public.rental_guarantee latest
 where latest.company_id=c.company_id and latest.contract_id=c.id order by latest.revision desc limit 1) g on true
left join public.property p on p.company_id=c.company_id and p.id=c.property_id
left join public.person l on l.company_id=c.company_id and l.id=c.landlord_id
left join public.person t on t.company_id=c.company_id and t.id=c.tenant_id
where c.status='active' and (g.revision is null or g.kind='none');
revoke all on public.rental_guarantee_missing from public,anon,authenticated;
grant select on public.rental_guarantee_missing to authenticated;
