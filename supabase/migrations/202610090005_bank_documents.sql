-- Private registry foundation. No payments or public document URLs.
create table public.person_bank_account (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.company(id) on delete cascade,
 person_id uuid not null,
 bank text not null check(length(trim(bank)) between 2 and 120),
 agency text not null check(length(trim(agency)) between 1 and 20),
 account text not null check(length(trim(account)) between 1 and 40),
 account_type text not null check(account_type in ('corrente','poupanca','pagamento')),
 holder_name text not null check(length(trim(holder_name)) between 2 and 160),
 holder_document text not null check(holder_document ~ '^([0-9]{11}|[A-Z0-9]{12}[0-9]{2})$'),
 archived boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 foreign key(company_id,person_id) references public.person(company_id,id)
);
create index person_bank_account_subject on public.person_bank_account(company_id,person_id,created_at desc);

create table public.rental_document (
 id uuid primary key default gen_random_uuid(),
 company_id uuid not null references public.company(id) on delete cascade,
 person_id uuid,
 property_id uuid,
 title text not null check(length(trim(title)) between 2 and 160),
 file_name text not null check(length(trim(file_name)) between 1 and 240),
 mime_type text not null check(mime_type in ('application/pdf','image/jpeg','image/png','image/webp')),
 file_size bigint not null check(file_size between 1 and 10485760),
 object_path text not null unique,
 status text not null default 'pending' check(status in ('pending','ready')),
 archived boolean not null default false,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check(num_nonnulls(person_id,property_id)=1),
 foreign key(company_id,person_id) references public.person(company_id,id),
 foreign key(company_id,property_id) references public.property(company_id,id)
);
create index rental_document_person on public.rental_document(company_id,person_id,created_at desc);
create index rental_document_property on public.rental_document(company_id,property_id,created_at desc);

create function private.validate_private_registry() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if TG_OP='UPDATE' then
  if (to_jsonb(new)-array['archived','updated_at','status']) is distinct from (to_jsonb(old)-array['archived','updated_at','status']) then
   raise exception 'Dados imutáveis. Arquive o registro e cadastre uma nova versão';
  end if;
 end if;
 if TG_OP='INSERT' and new.person_id is not null and not exists(select 1 from public.person where id=new.person_id and company_id=new.company_id and not archived) then
  raise exception 'Pessoa ativa não encontrada nesta imobiliária';
 end if;
 if TG_TABLE_NAME='person_bank_account' then
  new.holder_document:=upper(regexp_replace(new.holder_document,'[. /-]','','g'));
 else
  if TG_OP='INSERT' then
   new.object_path:=new.company_id::text||'/'||new.id::text||'/file';
   if new.status<>'pending' then raise exception 'O envio deve começar pendente'; end if;
  else
   if old.status='ready' and new.status<>'ready' then raise exception 'Envio já concluído'; end if;
   if new.status='ready' and old.status='pending' and not exists(
    select 1 from storage.objects where bucket_id='rental-documents' and name=new.object_path
   ) then raise exception 'O arquivo ainda não foi recebido'; end if;
  end if;
 end if;
 return new;
end $$;

do $$ declare t text; begin
 foreach t in array array['person_bank_account','rental_document'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on public.%I from anon,authenticated',t);
  execute format('grant select,insert,update on public.%I to authenticated',t);
  execute format('create policy private_registry_read on public.%I for select to authenticated using (private.is_super_admin() or private.has_company_role(company_id,array[''owner'',''admin'',''financeiro'']))',t);
  execute format('create policy private_registry_insert on public.%I for insert to authenticated with check (private.is_super_admin() or private.has_company_role(company_id,array[''owner'',''admin'',''financeiro'']))',t);
  execute format('create policy private_registry_update on public.%I for update to authenticated using (private.is_super_admin() or private.has_company_role(company_id,array[''owner'',''admin'',''financeiro''])) with check (private.is_super_admin() or private.has_company_role(company_id,array[''owner'',''admin'',''financeiro'']))',t);
  execute format('create trigger validate_private_registry before insert or update on public.%I for each row execute function private.validate_private_registry()',t);
  execute format('create trigger touch_updated_at before update on public.%I for each row execute function private.touch_updated_at()',t);
  execute format('create trigger audit_registry after insert or update on public.%I for each row execute function private.audit_registry()',t);
 end loop;
end $$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('rental-documents','rental-documents',false,10485760,array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

-- RLS on rental_document also checks role, company state and tenant membership.
-- No UPDATE/DELETE policies: existing binary versions cannot be replaced via clients.
create policy rental_documents_read on storage.objects for select to authenticated
using(bucket_id='rental-documents' and exists(select 1 from public.rental_document d where d.object_path=name));
create policy rental_documents_insert on storage.objects for insert to authenticated
with check(bucket_id='rental-documents' and exists(select 1 from public.rental_document d where d.object_path=name and d.status='pending' and not d.archived));
