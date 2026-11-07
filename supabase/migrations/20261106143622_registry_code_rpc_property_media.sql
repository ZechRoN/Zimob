alter table public.property drop constraint property_type_check;
alter table public.property add constraint property_type_check check(type in ('apartamento','casa','sala','salao','terreno','comercial','rural'));

create function private.next_registry_code(cid uuid,kind text,property_type text default null) returns text
language plpgsql security definer set search_path='' as $$
declare prefix text; serial text; candidate text;
begin
 if kind='contract' then prefix:='CT';
 elsif kind='property' then prefix:=case property_type when 'apartamento' then 'AP' when 'casa' then 'CA' when 'sala' then 'SA' when 'salao' then 'SO' when 'terreno' then 'TE' when 'comercial' then 'CO' when 'rural' then 'RU' end;
 end if;
 if prefix is null then raise exception 'Tipo de cadastro inválido'; end if;
 perform pg_advisory_xact_lock(hashtextextended(cid::text||kind,0));
 loop
  serial:=nextval('private.registry_code_seq')::text;
  candidate:=prefix||' '||lpad(serial,greatest(3,length(serial)),'0');
  if kind='contract' then exit when not exists(select 1 from public.rental_contract where company_id=cid and upper(trim(code))=candidate);
  else exit when not exists(select 1 from public.property where company_id=cid and upper(trim(code))=candidate); end if;
 end loop;
 return candidate;
end $$;
revoke all on function private.next_registry_code(uuid,text,text) from public,anon,authenticated;

create function public.zimob_next_registry_code(input jsonb) returns text
language plpgsql security definer set search_path='' as $$
declare cid uuid:=(input->>'company_id')::uuid;kind text:=input->>'kind';roles text[];
begin
 if kind='property' then roles:=array['owner','admin','corretor','captador'];
 elsif kind='contract' then roles:=array['owner','admin','financeiro'];
 else raise exception 'Tipo de cadastro inválido'; end if;
 if auth.uid() is null or cid is null or not(private.is_super_admin() or private.has_company_role(cid,roles)) then raise exception 'Sem permissão para gerar este código'; end if;
 return private.next_registry_code(cid,kind,input->>'property_type');
end $$;
revoke all on function public.zimob_next_registry_code(jsonb) from public,anon;
grant execute on function public.zimob_next_registry_code(jsonb) to authenticated;

create or replace function private.assign_registry_code() returns trigger
language plpgsql security definer set search_path='' as $$
declare kind text; property_type text;
begin
 kind:=case when TG_TABLE_NAME='rental_contract' then 'contract' else 'property' end;
 if TG_TABLE_NAME='property' then property_type:=new.type; end if;
 if TG_OP='UPDATE' and new.code is not distinct from old.code then return new; end if;
 perform pg_advisory_xact_lock(hashtextextended(new.company_id::text||kind,0));
 if nullif(trim(new.code),'') is null then
  new.code:=private.next_registry_code(new.company_id,kind,property_type);
 elsif kind='property' and exists(select 1 from public.property p where p.company_id=new.company_id and p.id is distinct from new.id and upper(trim(p.code))=upper(trim(new.code))) then
  raise exception 'Código já cadastrado nesta imobiliária' using errcode='23505';
 end if;
 return new;
end $$;
drop trigger assign_registry_code on public.property;
create trigger assign_registry_code before insert or update of code on public.property for each row execute function private.assign_registry_code();
drop trigger assign_registry_code on public.rental_contract;
create trigger assign_registry_code before insert or update of code on public.rental_contract for each row execute function private.assign_registry_code();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('property-photos','property-photos',true,15728640,array['image/jpeg','image/png','image/webp','image/gif'])
on conflict(id) do update set file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
