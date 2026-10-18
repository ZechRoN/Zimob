create table public.rental_occurrence_task (
 id uuid primary key,
 company_id uuid not null references public.company(id) on delete cascade,
 occurrence_id uuid not null,
 title text not null check(length(trim(title)) between 3 and 200),
 done boolean not null default false,
 archived boolean not null default false,
 version integer not null default 1 check(version>0),
 created_by uuid not null,
 created_at timestamptz not null default clock_timestamp(),
 updated_at timestamptz not null default clock_timestamp(),
 completed_by uuid,
 completed_name text,
 completed_at timestamptz,
 foreign key(company_id,occurrence_id) references public.rental_occurrence(company_id,id),
 check((done and completed_by is not null and completed_name is not null and completed_at is not null)
   or (not done and completed_by is null and completed_name is null and completed_at is null))
);
create index rental_occurrence_task_list on public.rental_occurrence_task(company_id,occurrence_id,archived,created_at,id);
alter table public.rental_occurrence_task enable row level security;
revoke all on public.rental_occurrence_task from anon,authenticated;
grant select on public.rental_occurrence_task to authenticated;
create policy rental_occurrence_task_read on public.rental_occurrence_task for select to authenticated
 using(private.is_super_admin() or private.has_company_role(company_id,array['owner','admin','financeiro']));
create trigger audit_registry after insert or update on public.rental_occurrence_task
 for each row execute function private.audit_registry();

create function public.zimob_occurrence_task(input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare task public.rental_occurrence_task; previous public.rental_occurrence_task; occurrence public.rental_occurrence;
 action_name text:=input->>'action'; v_title text:=trim(input->>'title'); note text:=trim(coalesce(input->>'note',''));
 actor_name text; event_body text;
begin
 if auth.uid() is null then raise exception 'Sem permissão'; end if;
 if action_name is null or action_name not in ('add','complete','reopen','archive','restore') then raise exception 'Ação de checklist inválida'; end if;
 if action_name='add' then
  select * into occurrence from public.rental_occurrence where id=(input->>'occurrence_id')::uuid;
 else
  select * into task from public.rental_occurrence_task where id=(input->>'id')::uuid;
  select * into occurrence from public.rental_occurrence where id=task.occurrence_id;
 end if;
 if occurrence.id is null or not(private.is_super_admin() or private.has_company_role(occurrence.company_id,array['owner','admin','financeiro'])) then raise exception 'Ocorrência não encontrada ou sem permissão'; end if;
 -- One lock order for all checklist actions, serializing the active-item limit.
 select * into occurrence from public.rental_occurrence where id=occurrence.id for update;
 select coalesce(nullif(trim(u.nome),''),u.email) into actor_name from public.company_user u where u.company_id=occurrence.company_id and u.user_id=auth.uid();
 actor_name:=coalesce(actor_name,auth.jwt()->>'email','Administrador');
 if action_name='add' then
  if v_title is null or length(v_title) not between 3 and 200 then raise exception 'Informe tarefa de 3 a 200 caracteres'; end if;
  if input->>'id' is null then raise exception 'Identificador da tarefa obrigatório'; end if;
  select * into task from public.rental_occurrence_task where id=(input->>'id')::uuid;
  if task.id is not null then
   if task.occurrence_id=occurrence.id and task.title=v_title then return to_jsonb(task); end if;
   raise exception 'Identificador da tarefa já existe';
  end if;
  if (select count(*) from public.rental_occurrence_task where occurrence_id=occurrence.id and not archived)>=50 then raise exception 'Limite de 50 tarefas ativas. Arquive tarefas que não serão usadas'; end if;
  insert into public.rental_occurrence_task(id,company_id,occurrence_id,title,created_by)
   values((input->>'id')::uuid,occurrence.company_id,occurrence.id,v_title,auth.uid()) returning * into task;
  event_body:='Tarefa adicionada ao checklist: '||task.title;
 else
  select * into task from public.rental_occurrence_task where id=(input->>'id')::uuid for update;
  if input->>'expected' is null or (input->>'expected')::integer<>task.version then raise exception 'Tarefa atualizada por outra pessoa. Confira o checklist novamente'; end if;
  if action_name in ('reopen','archive','restore') and length(note) not between 3 and 1000 then raise exception 'Informe justificativa de 3 a 1000 caracteres'; end if;
  if task.archived and action_name in ('complete','reopen') then raise exception 'Tarefa arquivada. Restaure antes de alterar'; end if;
  if (action_name='complete' and task.done) or (action_name='reopen' and not task.done) or (action_name='archive' and task.archived) or (action_name='restore' and not task.archived) then return to_jsonb(task); end if;
  if action_name='restore' and (select count(*) from public.rental_occurrence_task where occurrence_id=occurrence.id and not archived)>=50 then raise exception 'Limite de 50 tarefas ativas'; end if;
  previous:=task;
  if action_name='complete' then task.done:=true;task.completed_by:=auth.uid();task.completed_name:=actor_name;task.completed_at:=clock_timestamp();
  elsif action_name='reopen' then task.done:=false;task.completed_by:=null;task.completed_name:=null;task.completed_at:=null;
  elsif action_name='archive' then task.archived:=true;
  else task.archived:=false;
  end if;
  update public.rental_occurrence_task set done=task.done,archived=task.archived,completed_by=task.completed_by,completed_name=task.completed_name,completed_at=task.completed_at,version=version+1,updated_at=clock_timestamp()
   where id=task.id returning * into task;
  event_body:=case action_name when 'complete' then 'Tarefa concluída: ' when 'reopen' then 'Tarefa desmarcada: ' when 'archive' then 'Tarefa arquivada: ' else 'Tarefa restaurada: ' end||task.title;
  if note<>'' then event_body:=event_body||'. '||note; end if;
 end if;
 insert into public.rental_occurrence_event(company_id,occurrence_id,kind,body,audience,changes,actor_id,actor_name)
 values(occurrence.company_id,occurrence.id,'message',event_body,'internal',jsonb_build_object('checklist_before',to_jsonb(previous),'checklist_after',to_jsonb(task)),auth.uid(),actor_name);
 return to_jsonb(task);
end $$;
revoke all on function public.zimob_occurrence_task(jsonb) from public,anon;
grant execute on function public.zimob_occurrence_task(jsonb) to authenticated;
