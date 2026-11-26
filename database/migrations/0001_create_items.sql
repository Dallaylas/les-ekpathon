-- 0001_create_items.sql
-- Creates the items table used by /items, with row-level security enabled.
-- Anyone using the anon key can read rows; nobody can write through the API
-- until a write policy is added.

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

alter table public.items enable row level security;

-- Make sure the anon role can read the table at all; RLS then decides which rows.
grant select on public.items to anon;

drop policy if exists "Anon can read items" on public.items;
create policy "Anon can read items"
  on public.items
  for select
  to anon
  using (true);
