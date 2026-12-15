-- Applied to project frwkdyqjkjorvytszmjf as migration rahl_state_v1 (2026-12-15). Kept here as the source of truth.
create table public.rahl_state (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  rev        bigint not null default 1,
  updated_at timestamptz not null default now(),
  constraint rahl_state_data_is_object check (jsonb_typeof(data) = 'object'),
  constraint rahl_state_data_size check (pg_column_size(data) < 2000000)
);
alter table public.rahl_state enable row level security;
alter table public.rahl_state force row level security;
create policy "rahl_state select own" on public.rahl_state for select to authenticated using ((select auth.uid()) = user_id);
create policy "rahl_state insert own" on public.rahl_state for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "rahl_state update own" on public.rahl_state for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "rahl_state delete own" on public.rahl_state for delete to authenticated using ((select auth.uid()) = user_id);
revoke all on public.rahl_state from anon;
grant select, insert, update, delete on public.rahl_state to authenticated;
create function public.rahl_state_bump() returns trigger language plpgsql set search_path = '' as $$
begin new.rev := old.rev + 1; new.updated_at := now(); new.user_id := old.user_id; return new; end $$;
create trigger rahl_state_bump before update on public.rahl_state for each row execute function public.rahl_state_bump();
create function public.rahl_push(p_data jsonb, p_base bigint) returns bigint language plpgsql security invoker set search_path = '' as $$
declare v bigint;
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  if p_base is null then
    insert into public.rahl_state(user_id, data) values ((select auth.uid()), p_data) on conflict (user_id) do nothing returning rev into v;
  else
    update public.rahl_state set data = p_data where user_id = (select auth.uid()) and rev = p_base returning rev into v;
  end if;
  return v;
end $$;
revoke all on function public.rahl_push(jsonb, bigint) from public, anon;
grant execute on function public.rahl_push(jsonb, bigint) to authenticated;
