-- Accounts, scores, events, news and push.
--
-- Who may do what:
--   anyone    reads profiles, scores, published events and published news
--   players   change their own name and hero, and their own push subscriptions
--   admins    manage events and news
--   server    (service_role) records scores, after re-running the program
--
-- Every table has row level security, and rights are granted one by one.

-- ---------- Tables ----------

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9]([a-z0-9-]{1,18})[a-z0-9]$'),
  hero smallint not null default 0 check (hero between 0 and 8),
  created_at timestamptz not null default now()
);

-- Separate from profiles, so that no profile update can ever make an admin.
create table public.admins (
  user_id uuid primary key references public.profiles on delete cascade
);

-- The best result of each player on each level.
create table public.solves (
  user_id uuid not null references public.profiles on delete cascade,
  level_slug text not null,
  stars smallint not null check (stars between 1 and 3),
  points int not null check (points > 0),
  blocks int not null check (blocks > 0),
  steps int not null check (steps >= 0),
  solved_at timestamptz not null default now(),
  improved_at timestamptz not null default now(),
  primary key (user_id, level_slug)
);
create index solves_by_level on public.solves (level_slug, steps, blocks, improved_at);

-- Solutions sent per day, for the activity calendar and the daily limit. Days are Indian days.
create table public.activity (
  user_id uuid not null references public.profiles on delete cascade,
  day date not null default (now() at time zone 'Asia/Kolkata')::date,
  runs int not null default 1,
  primary key (user_id, day)
);
create index activity_by_day on public.activity (day);

create table public.events (
  id bigint generated always as identity primary key,
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,50}$'),
  title text not null check (length(title) between 3 and 60),
  blurb text not null check (length(blurb) between 3 and 400),
  level_slugs text[] not null check (cardinality(level_slugs) between 1 and 100),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  published boolean not null default false,
  check (ends_at > starts_at)
);
create index events_by_end on public.events (ends_at);

-- Results during an event. Everyone starts from zero, whatever they solved before.
create table public.event_solves (
  event_id bigint not null references public.events on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  level_slug text not null,
  stars smallint not null check (stars between 1 and 3),
  points int not null check (points > 0),
  improved_at timestamptz not null default now(),
  primary key (event_id, user_id, level_slug)
);
create index event_solves_by_user on public.event_solves (user_id);

create table public.announcements (
  id bigint generated always as identity primary key,
  title text not null check (length(title) between 3 and 80),
  body text not null check (length(body) between 3 and 1000),
  -- A page of this site, or a safe link. Never javascript: or data:.
  link text check (link ~ '^(/[^/\\]|/$|https://)' and length(link) <= 300),
  pinned boolean not null default false,
  publish_at timestamptz not null default now(),
  pushed_at timestamptz
);
create index announcements_by_date on public.announcements (publish_at desc);

create table public.push_subscriptions (
  endpoint text primary key check (length(endpoint) <= 1000),
  user_id uuid not null references public.profiles on delete cascade,
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  created_at timestamptz not null default now()
);
create index push_subscriptions_by_user on public.push_subscriptions (user_id);

-- ---------- Functions ----------

create function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admins where user_id = (select auth.uid())) $$;

-- Every new account gets a profile, named after the GitHub account if possible.
create function public.create_profile() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  wanted text := trim(both '-' from left(regexp_replace(lower(coalesce(new.raw_user_meta_data ->> 'user_name', '')), '[^a-z0-9]+', '-', 'g'), 20));
begin
  if wanted !~ '^[a-z0-9]([a-z0-9-]{1,18})[a-z0-9]$' or exists (select 1 from public.profiles where username = wanted) then
    wanted := 'player-' || right(new.id::text, 12);
  end if;
  insert into public.profiles (id, username, hero) values (new.id, wanted, abs(hashtext(new.id::text)::bigint) % 9);
  return new;
end $$;

create trigger create_profile after insert on auth.users
for each row execute function public.create_profile();

-- Counts solutions before they are checked, because checking is what costs. False means over the daily limit.
create function public.count_runs(p_user uuid, p_runs int)
returns boolean language sql security definer set search_path = ''
as $$
  insert into public.activity as a (user_id, runs) values (p_user, p_runs)
  on conflict (user_id, day) do update set runs = a.runs + excluded.runs
  returning runs <= 500
$$;

-- Saves a result the server has checked.
create function public.record_solve(p_user uuid, p_level text, p_stars int, p_points int, p_blocks int, p_steps int)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.solves as s (user_id, level_slug, stars, points, blocks, steps)
  values (p_user, p_level, p_stars, p_points, p_blocks, p_steps)
  on conflict (user_id, level_slug) do update
  set stars = excluded.stars, points = excluded.points, blocks = excluded.blocks, steps = excluded.steps, improved_at = now()
  where (excluded.points, -excluded.steps, -excluded.blocks) > (s.points, -s.steps, -s.blocks);

  insert into public.event_solves as e (event_id, user_id, level_slug, stars, points)
  select id, p_user, p_level, p_stars, p_points from public.events
  where published and now() between starts_at and ends_at and p_level = any (level_slugs)
  on conflict (event_id, user_id, level_slug) do update
  set stars = excluded.stars, points = excluded.points, improved_at = now()
  where excluded.points > e.points;
end $$;

-- Numbers for the admin page.
create function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'admins only' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'players', (select count(*) from public.profiles),
    'solves', (select count(*) from public.solves),
    'subscribers', (select count(distinct user_id) from public.push_subscriptions),
    'days', (
      select jsonb_agg(jsonb_build_object('day', d::date, 'players', (select count(*) from public.activity a where a.day = d::date)) order by d)
      from generate_series((now() at time zone 'Asia/Kolkata')::date - 13, (now() at time zone 'Asia/Kolkata')::date, interval '1 day') d
    ),
    'levels', (
      select coalesce(jsonb_object_agg(level_slug, jsonb_build_object('solved', solved, 'stars', stars)), '{}')
      from (select level_slug, count(*) solved, round(avg(stars), 1) stars from public.solves group by level_slug) l
    )
  );
end $$;

-- ---------- Rankings ----------

-- Equal points: whoever got there first is ahead.
create view public.leaderboard with (security_invoker = true) as
select p.username, p.hero, sum(s.points)::int points, sum(s.stars)::int stars, count(*)::int solved,
  rank() over (order by sum(s.points) desc, max(s.improved_at))::int place
from public.solves s join public.profiles p on p.id = s.user_id
group by p.id;

create view public.event_leaderboard with (security_invoker = true) as
select e.event_id, p.username, p.hero, sum(e.points)::int points, sum(e.stars)::int stars, count(*)::int solved,
  rank() over (partition by e.event_id order by sum(e.points) desc, max(e.improved_at))::int place
from public.event_solves e join public.profiles p on p.id = e.user_id
group by e.event_id, p.id;

create view public.level_leaderboard with (security_invoker = true) as
select s.level_slug, p.username, p.hero, s.stars::int stars, s.steps, s.blocks,
  rank() over (partition by s.level_slug order by s.stars desc, s.steps, s.blocks, s.improved_at)::int place
from public.solves s join public.profiles p on p.id = s.user_id;

-- ---------- Rights ----------

alter table public.profiles enable row level security;
alter table public.admins enable row level security;
alter table public.solves enable row level security;
alter table public.activity enable row level security;
alter table public.events enable row level security;
alter table public.event_solves enable row level security;
alter table public.announcements enable row level security;
alter table public.push_subscriptions enable row level security;

-- Start from nothing: some projects grant everything on new tables by default.
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

grant select on public.profiles, public.solves, public.activity, public.events, public.event_solves, public.announcements,
  public.leaderboard, public.event_leaderboard, public.level_leaderboard to anon, authenticated;
grant update (username, hero) on public.profiles to authenticated;
grant insert, update, delete on public.events, public.announcements to authenticated;
grant select, insert, delete on public.push_subscriptions to authenticated;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.admin_stats() to authenticated;

grant all on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;

create policy "anyone reads profiles" on public.profiles for select using (true);
create policy "players edit their own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "anyone reads solves" on public.solves for select using (true);
create policy "anyone reads activity" on public.activity for select using (true);
create policy "anyone reads event results" on public.event_solves for select using (true);

create policy "anyone reads published events" on public.events for select using (published or (select public.is_admin()));
create policy "admins manage events" on public.events for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "anyone reads published news" on public.announcements for select using (publish_at <= now() or (select public.is_admin()));
create policy "admins manage news" on public.announcements for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "players see their own devices" on public.push_subscriptions for select to authenticated using (user_id = (select auth.uid()));
create policy "players add their own devices" on public.push_subscriptions for insert to authenticated with check (user_id = (select auth.uid()));
create policy "players remove their own devices" on public.push_subscriptions for delete to authenticated using (user_id = (select auth.uid()));
