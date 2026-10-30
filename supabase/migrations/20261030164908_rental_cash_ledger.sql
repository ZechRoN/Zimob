create table public.rental_cash_entry (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.company(id),
 closing_id uuid not null references public.rental_closing(id),
 kind text not null check(kind in ('receipt','transfer')),
 amount numeric(14,2) not null check(amount>0 and amount<=999999999.99),
 paid_on date not null,
 reference text not null check(length(trim(reference)) between 3 and 500),
 reverses_id uuid unique references public.rental_cash_entry(id),
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default clock_timestamp()
);
create index rental_cash_closing on public.rental_cash_entry(company_id,closing_id,created_at);
alter table public.rental_cash_entry enable row level security;
revoke all on public.rental_cash_entry from public,anon,authenticated;
grant select,insert on public.rental_cash_entry to authenticated;
create policy rental_cash_read on public.rental_cash_entry for select to authenticated using(private.is_super_admin() or private.has_company_role(company_id,array['owner','admin','financeiro']));
create policy rental_cash_insert on public.rental_cash_entry for insert to authenticated with check((private.is_super_admin() or private.has_company_role(company_id,array['owner','admin','financeiro'])) and created_by=auth.uid());
create function private.validate_cash_entry() returns trigger language plpgsql security invoker set search_path='' as $$
declare closing public.rental_closing; original public.rental_cash_entry;
begin
 perform pg_advisory_xact_lock(hashtextextended(new.closing_id::text,0));
 select * into closing from public.rental_closing where id=new.closing_id and company_id=new.company_id;
 if closing.id is null then raise exception 'Fechamento não encontrado nesta imobiliária'; end if;
 if new.reverses_id is null and closing.status<>'closed' then raise exception 'Fechamento cancelado não recebe novos pagamentos'; end if;
 if new.paid_on>current_date then raise exception 'Pagamento não pode ter data futura'; end if;
 if new.reverses_id is not null then
  select * into original from public.rental_cash_entry where id=new.reverses_id;
  if original.id is null or original.reverses_id is not null or original.company_id<>new.company_id or original.closing_id<>new.closing_id or original.kind<>new.kind or original.amount<>new.amount then raise exception 'Estorno deve corresponder ao lançamento original'; end if;
 end if;
 return new;
end $$;
create trigger validate_cash_entry before insert on public.rental_cash_entry for each row execute function private.validate_cash_entry();
