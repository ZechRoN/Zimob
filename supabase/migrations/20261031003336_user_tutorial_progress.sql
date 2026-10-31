create table public.user_tutorial_progress (
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 tutorial_id text not null check(length(tutorial_id) between 1 and 240),
 status text not null check(status in ('in_progress','completed','ignored')),
 step integer not null default 0 check(step between 0 and 100),
 updated_at timestamptz not null default now(),
 primary key(user_id,tutorial_id)
);
alter table public.user_tutorial_progress enable row level security;
revoke all on public.user_tutorial_progress from public,anon,authenticated;
grant select,insert,update on public.user_tutorial_progress to authenticated;
create policy tutorial_read on public.user_tutorial_progress for select to authenticated using(user_id=(select auth.uid()));
create policy tutorial_insert on public.user_tutorial_progress for insert to authenticated with check(user_id=(select auth.uid()));
create policy tutorial_update on public.user_tutorial_progress for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create trigger touch_updated_at before update on public.user_tutorial_progress for each row execute function private.touch_updated_at();
