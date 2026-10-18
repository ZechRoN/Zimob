-- Respect the caller's RLS policies on every underlying registry.
create view public.rental_guarantee_current with (security_invoker=true) as
select g.id,g.company_id,g.contract_id,g.revision,g.kind,g.party_name,g.reference,g.expires_on,g.amount,
 c.code as contract_code,p.title as property_title,l.name as landlord_name,t.name as tenant_name
from public.rental_guarantee g
join public.rental_contract c on c.company_id=g.company_id and c.id=g.contract_id
left join public.property p on p.company_id=c.company_id and p.id=c.property_id
left join public.person l on l.company_id=c.company_id and l.id=c.landlord_id
left join public.person t on t.company_id=c.company_id and t.id=c.tenant_id
where c.status='active' and g.kind<>'none'
 and not exists(select 1 from public.rental_guarantee newer
  where newer.company_id=g.company_id and newer.contract_id=g.contract_id and newer.revision>g.revision);
revoke all on public.rental_guarantee_current from public,anon,authenticated;
grant select on public.rental_guarantee_current to authenticated;
