-- Odd Loads: database setup. Safe to run more than once, and safe to run over an older version of it.
-- It only touches the tables and functions named odd_loads_. It does not touch any other game's tables.

-- 1. Careers. Each account can have any number of them, one row each.
create table if not exists public.odd_loads_careers (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  rev integer not null check (rev > 0),
  writer text not null check (length(writer) <= 40),
  career text not null check (length(career) <= 1000000),
  saved_at timestamptz not null default now()
);
-- which career it is, and a short summary of it for the career list, the map and the leaderboard
alter table public.odd_loads_careers
  add column if not exists slot text not null default 'main' check (length(slot) between 1 and 40),
  add column if not exists who text check (length(who) between 1 and 40),
  add column if not exists sex text check (sex in ('f', 'm')),
  add column if not exists co text check (length(co) <= 40),
  add column if not exists veh text check (length(veh) <= 60),
  add column if not exists trl text check (length(trl) <= 60),
  add column if not exists spot text check (length(spot) <= 40),
  add column if not exists nxt text check (length(nxt) <= 40),
  add column if not exists dest text check (length(dest) <= 40),
  add column if not exists along real check (along between 0 and 1),
  add column if not exists cash bigint,
  add column if not exists earned bigint check (earned >= 0),
  add column if not exists jobs integer check (jobs >= 0),
  add column if not exists miles bigint check (miles >= 0),
  add column if not exists day integer check (day >= 0),
  add column if not exists rating numeric(3, 2) check (rating between 0 and 5),
  add column if not exists wk integer check (wk > 0),
  add column if not exists wknet bigint,
  add column if not exists wkrank smallint check (wkrank between 1 and 20),
  add column if not exists made_at timestamptz not null default now();
-- wk, wknet and wkrank are the latest shared week of the game show: which week, the profit and the place
-- the career you already have stays as it is, and becomes one of many
do $$ begin
  if (select array_length(conkey, 1) from pg_constraint where conrelid = 'public.odd_loads_careers'::regclass and contype = 'p') = 1 then
    alter table public.odd_loads_careers drop constraint odd_loads_careers_pkey;
    alter table public.odd_loads_careers add constraint odd_loads_careers_pkey primary key (user_id, slot);
  end if;
end $$;
-- the server's clock decides when a career was last played
create or replace function public.odd_loads_stamp() returns trigger language plpgsql set search_path = '' as $$ begin new.saved_at := now(); return new; end $$;
drop trigger if exists odd_loads_stamp on public.odd_loads_careers;
create trigger odd_loads_stamp before insert or update on public.odd_loads_careers for each row execute function public.odd_loads_stamp();

alter table public.odd_loads_careers enable row level security;
revoke all on public.odd_loads_careers from anon, authenticated;
grant select, insert, update, delete on public.odd_loads_careers to authenticated;
-- Each player can only reach their own careers.
drop policy if exists "own career read" on public.odd_loads_careers;
drop policy if exists "own career add" on public.odd_loads_careers;
drop policy if exists "own career change" on public.odd_loads_careers;
drop policy if exists "own career delete" on public.odd_loads_careers;
create policy "own career read" on public.odd_loads_careers for select to authenticated using (auth.uid() = user_id);
create policy "own career add" on public.odd_loads_careers for insert to authenticated with check (auth.uid() = user_id);
create policy "own career change" on public.odd_loads_careers for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own career delete" on public.odd_loads_careers for delete to authenticated using (auth.uid() = user_id);

-- 2. Players: a username, and whether they share. Sharing is off until they turn it on.
create table if not exists public.odd_loads_players (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  share boolean not null default false
);
create unique index if not exists odd_loads_username on public.odd_loads_players (lower(username));
alter table public.odd_loads_players enable row level security;
revoke all on public.odd_loads_players from anon, authenticated;
grant select, insert, update on public.odd_loads_players to authenticated;
drop policy if exists "own player read" on public.odd_loads_players;
drop policy if exists "own player add" on public.odd_loads_players;
drop policy if exists "own player change" on public.odd_loads_players;
create policy "own player read" on public.odd_loads_players for select to authenticated using (auth.uid() = user_id);
create policy "own player add" on public.odd_loads_players for insert to authenticated with check (auth.uid() = user_id);
create policy "own player change" on public.odd_loads_players for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 3. What signed-in players can see of each other: only careers whose player shares, and only the columns below.
-- Never an email address, an account id or the save itself. Returns the recent ones and the top 100 of each kind.
drop function if exists public.odd_loads_world();
create function public.odd_loads_world() returns table (
  id text, mine text, username text, who text, sex text, co text, veh text, trl text, spot text, nxt text, dest text, along real,
  earned bigint, jobs integer, miles bigint, day integer, rating numeric, ago bigint, wk integer, wknet bigint, wkrank smallint
) language sql stable security definer set search_path = '' as $$
  select md5(q.user_id::text || q.slot), case when q.user_id = auth.uid() then q.slot end, q.username, q.who, q.sex, q.co, q.veh, q.trl, q.spot, q.nxt, q.dest, q.along,
    q.earned, q.jobs, q.miles, q.day, q.rating, greatest(0, extract(epoch from now() - q.saved_at))::bigint, q.wk, q.wknet, q.wkrank
  from (
    select c.*, p.username,
      row_number() over (order by c.saved_at desc) as r1, row_number() over (order by c.earned desc nulls last) as r2, row_number() over (order by c.jobs desc nulls last) as r3,
      row_number() over (order by c.rating desc nulls last, c.jobs desc) as r4, row_number() over (order by c.miles desc nulls last) as r5
    from public.odd_loads_careers c join public.odd_loads_players p on p.user_id = c.user_id
    where p.share and c.who is not null
  ) q
  where auth.uid() is not null and (q.r1 <= 150 or least(q.r2, q.r3, q.r4, q.r5) <= 100)
$$;
revoke all on function public.odd_loads_world() from public, anon;
grant execute on function public.odd_loads_world() to authenticated;
notify pgrst, 'reload schema';
