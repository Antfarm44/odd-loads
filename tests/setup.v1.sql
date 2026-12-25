-- Odd Loads: one-time setup. Safe to run more than once.
-- Adds one new table. It does not touch any other game's tables.
create table if not exists public.odd_loads_careers (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  rev integer not null check (rev > 0),
  writer text not null check (length(writer) <= 40),
  career text not null check (length(career) <= 1000000),
  saved_at timestamptz not null default now()
);
alter table public.odd_loads_careers enable row level security;
revoke all on public.odd_loads_careers from anon, authenticated;
grant select, insert, update on public.odd_loads_careers to authenticated;

-- Each player can only reach their own career.
drop policy if exists "own career read" on public.odd_loads_careers;
drop policy if exists "own career add" on public.odd_loads_careers;
drop policy if exists "own career change" on public.odd_loads_careers;
create policy "own career read" on public.odd_loads_careers for select to authenticated using (auth.uid() = user_id);
create policy "own career add" on public.odd_loads_careers for insert to authenticated with check (auth.uid() = user_id);
create policy "own career change" on public.odd_loads_careers for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
