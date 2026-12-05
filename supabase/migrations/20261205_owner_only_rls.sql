-- Owner-only access for Flowboard. Already applied to the hosted project.
-- If you recreate the database from scratch, run this after creating `boards` and `cards`.
-- (On a database that already has boards, backfill user_id for them before the SET NOT NULL line.)

-- 1. Ownership: every board belongs to the user who created it.
alter table public.boards
  add column user_id uuid references auth.users (id) on delete cascade default auth.uid();
alter table public.boards alter column user_id set not null;

create index if not exists boards_user_id_idx on public.boards (user_id);
create index if not exists cards_board_id_idx on public.cards (board_id);

alter table public.boards enable row level security;
alter table public.cards enable row level security;

-- 2. Boards: only the owner can see or change them.
create policy boards_select on public.boards for select to authenticated
  using (user_id = (select auth.uid()));
create policy boards_insert on public.boards for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy boards_update on public.boards for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy boards_delete on public.boards for delete to authenticated
  using (user_id = (select auth.uid()));

-- 3. Cards: allowed only when the card's board belongs to the user.
create policy cards_select on public.cards for select to authenticated
  using (exists (select 1 from public.boards b where b.id = cards.board_id and b.user_id = (select auth.uid())));
create policy cards_insert on public.cards for insert to authenticated
  with check (exists (select 1 from public.boards b where b.id = cards.board_id and b.user_id = (select auth.uid())));
create policy cards_update on public.cards for update to authenticated
  using (exists (select 1 from public.boards b where b.id = cards.board_id and b.user_id = (select auth.uid())))
  with check (exists (select 1 from public.boards b where b.id = cards.board_id and b.user_id = (select auth.uid())));
create policy cards_delete on public.cards for delete to authenticated
  using (exists (select 1 from public.boards b where b.id = cards.board_id and b.user_id = (select auth.uid())));

-- 4. Least privilege: RLS does not cover TRUNCATE, and the app never needs these.
revoke truncate, references, trigger on public.boards, public.cards from authenticated, anon;
revoke all on public.boards, public.cards from anon;

-- 5. Size limits.
alter table public.boards add constraint boards_name_length check (char_length(name) <= 100);
alter table public.cards add constraint cards_title_length check (char_length(title) <= 200);
alter table public.cards add constraint cards_description_length check (char_length(description) <= 5000);
alter table public.cards add constraint cards_assignee_length check (char_length(assignee) <= 100);
