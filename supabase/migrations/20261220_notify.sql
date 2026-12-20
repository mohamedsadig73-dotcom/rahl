-- Prayer notifications (Web Push). Device subscriptions + per-prayer preferences; no account needed.
-- Tables are closed to clients (RLS on, no policies); browsers use only the three SECURITY DEFINER functions below.
-- Placeholders filled per project when applied: __APP_URL__ (the app the notification opens), __FN_URL__ (edge function).

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.rahl_notify (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  place text not null default '',
  lat double precision not null,
  lng double precision not null,
  tz text not null,
  method text not null,
  madhab text not null default 'Shafi',
  prefs jsonb not null default '{}'::jsonb,
  fails int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_sent_at timestamptz
);
create table if not exists public.rahl_notify_sent (
  sub uuid not null references public.rahl_notify(id) on delete cascade,
  key text not null,
  at timestamptz not null default now(),
  primary key (sub, key)
);
create table if not exists public.rahl_notify_config (
  id int primary key default 1 check (id = 1),
  app_url text not null,
  vapid_public text,
  vapid_private jsonb,
  cron_key text not null default encode(extensions.gen_random_bytes(24), 'hex')
);
insert into public.rahl_notify_config (id, app_url) values (1, '__APP_URL__') on conflict (id) do update set app_url = excluded.app_url;

alter table public.rahl_notify enable row level security;
alter table public.rahl_notify_sent enable row level security;
alter table public.rahl_notify_config enable row level security;
revoke all on public.rahl_notify, public.rahl_notify_sent, public.rahl_notify_config from anon, authenticated;

-- Save or update this device's subscription and preferences. Location is stored rounded (~1 km): enough for prayer times.
create or replace function public.rahl_notify_save(p jsonb) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  e text := p->>'endpoint';
  la double precision := (p->>'lat')::double precision;
  lo double precision := (p->>'lng')::double precision;
begin
  if e is null or length(e) > 1024 or e !~ '^https://(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/' then
    raise exception 'rahl: unsupported push endpoint'; end if;
  if coalesce(length(p->>'p256dh'), 0) not between 80 and 100 or coalesce(length(p->>'auth'), 0) not between 20 and 30 then
    raise exception 'rahl: bad keys'; end if;
  if la is null or lo is null or la not between -90 and 90 or lo not between -180 and 180 then raise exception 'rahl: bad location'; end if;
  if not exists (select 1 from pg_timezone_names where name = p->>'tz') then raise exception 'rahl: bad timezone'; end if;
  if coalesce(p->>'method', '') not in ('Qatar','UmmAlQura','Dubai','Kuwait','Egyptian','MuslimWorldLeague','Karachi','MoonsightingCommittee','NorthAmerica','Turkey','Singapore') then
    raise exception 'rahl: bad method'; end if;
  if (select count(*) from rahl_notify) >= 20000 and not exists (select 1 from rahl_notify where endpoint = e) then raise exception 'rahl: full'; end if;
  insert into rahl_notify (endpoint, p256dh, auth, place, lat, lng, tz, method, madhab, prefs)
  values (e, p->>'p256dh', p->>'auth', left(coalesce(p->>'place', ''), 60), round(la::numeric, 2), round(lo::numeric, 2), p->>'tz', p->>'method',
          case when p->>'madhab' = 'Hanafi' then 'Hanafi' else 'Shafi' end, coalesce(p->'prefs', '{}'::jsonb))
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, place = excluded.place, lat = excluded.lat, lng = excluded.lng,
    tz = excluded.tz, method = excluded.method, madhab = excluded.madhab, prefs = excluded.prefs, fails = 0, updated_at = now();
  return 'ok';
end $$;

create or replace function public.rahl_notify_remove(p_endpoint text) returns void
language sql security definer set search_path = public, pg_temp as $$ delete from rahl_notify where endpoint = p_endpoint $$;

-- The public half of the VAPID key (null until the edge function has run once and created the pair).
create or replace function public.rahl_notify_vapid() returns text
language sql stable security definer set search_path = public, pg_temp as $$ select vapid_public from rahl_notify_config where id = 1 $$;

revoke all on function public.rahl_notify_save(jsonb), public.rahl_notify_remove(text), public.rahl_notify_vapid() from public;
grant execute on function public.rahl_notify_save(jsonb), public.rahl_notify_remove(text), public.rahl_notify_vapid() to anon, authenticated;

-- Every minute: ask the edge function to send what is due. The key lives only in the closed config table.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.unschedule('rahl-notify') where exists (select 1 from cron.job where jobname = 'rahl-notify');
select cron.schedule('rahl-notify', '* * * * *', $cron$
  select net.http_post(
    url := '__FN_URL__',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', (select cron_key from public.rahl_notify_config where id = 1)),
    body := '{}'::jsonb,
    timeout_milliseconds := 25000)
$cron$);
