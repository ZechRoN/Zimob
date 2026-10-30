create sequence private.registry_code_seq;
grant usage on sequence private.registry_code_seq to authenticated;
create function private.assign_registry_code() returns trigger language plpgsql security invoker set search_path='' as $$
declare prefix text; candidate text;
begin
 if nullif(trim(new.code),'') is not null then return new; end if;
 if TG_TABLE_NAME='rental_contract' then prefix:='CT';
 else prefix:=case new.type when 'casa' then 'CA' when 'apartamento' then 'AP' when 'comercial' then 'SL' when 'terreno' then 'TE' else 'IM' end; end if;
 loop
  candidate:=prefix||'-'||nextval('private.registry_code_seq')::text;
  if TG_TABLE_NAME='rental_contract' then exit when not exists(select 1 from public.rental_contract where company_id=new.company_id and code=candidate);
  else exit when not exists(select 1 from public.property where company_id=new.company_id and code=candidate); end if;
 end loop;
 new.code:=candidate; return new;
end $$;
create trigger assign_registry_code before insert on public.property for each row execute function private.assign_registry_code();
create trigger assign_registry_code before insert on public.rental_contract for each row execute function private.assign_registry_code();
