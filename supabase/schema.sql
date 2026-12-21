-- Notenkompass: ein gespeicherter Stand pro Konto.
-- Im Supabase-Dashboard unter "SQL Editor" ausführen.

create table if not exists public.gradebooks (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.gradebooks enable row level security;

revoke all on public.gradebooks from anon;
grant select, insert, update, delete on public.gradebooks to authenticated;

drop policy if exists "gradebooks_select_own" on public.gradebooks;
create policy "gradebooks_select_own"
  on public.gradebooks for select
  using (auth.uid() = user_id);

drop policy if exists "gradebooks_insert_own" on public.gradebooks;
create policy "gradebooks_insert_own"
  on public.gradebooks for insert
  with check (auth.uid() = user_id);

drop policy if exists "gradebooks_update_own" on public.gradebooks;
create policy "gradebooks_update_own"
  on public.gradebooks for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "gradebooks_delete_own" on public.gradebooks;
create policy "gradebooks_delete_own"
  on public.gradebooks for delete
  using (auth.uid() = user_id);
