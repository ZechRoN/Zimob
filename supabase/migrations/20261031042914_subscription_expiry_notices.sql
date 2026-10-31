-- Paid subscription validity is independent from the trial and controls reminders only.
alter table public.company add column subscription_ends_on date;
comment on column public.company.subscription_ends_on is 'Inclusive paid subscription validity date; master-managed reminders, no automatic charge or suspension.';

create or replace function private.protect_company_system_fields()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
 if not private.is_super_admin() and (
  new.plano is distinct from old.plano or new.status is distinct from old.status
  or new.trial_ate is distinct from old.trial_ate
  or new.subscription_ends_on is distinct from old.subscription_ends_on
  or lower(coalesce(new.owner_email,'')) is distinct from lower(coalesce(old.owner_email,''))
 ) then
  raise exception 'Campos administrativos da imobiliária não podem ser alterados por este usuário';
 end if;
 return new;
end;
$$;

create function private.protect_subscription_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
 if new.subscription_ends_on is not null and not private.is_super_admin() then
  raise exception 'Campos administrativos da imobiliária não podem ser alterados por este usuário';
 end if;
 return new;
end;
$$;
create trigger protect_subscription_insert before insert on public.company
 for each row execute function private.protect_subscription_insert();
