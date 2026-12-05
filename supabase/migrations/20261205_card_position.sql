-- Manual ordering of cards within a column. Already applied to the hosted project.
-- Fractional positions let a card be dropped between two others by taking the midpoint,
-- without renumbering the column.
alter table public.cards add column position double precision;

update public.cards c
set position = r.rn * 1000
from (
  select id, row_number() over (partition by board_id, column_id order by created_at, id) as rn
  from public.cards
) r
where r.id = c.id;

alter table public.cards alter column position set not null;
-- New cards default to the end of their column (the client normally sets it explicitly).
alter table public.cards alter column position set default (extract(epoch from clock_timestamp()) * 1000);

create index if not exists cards_board_column_position_idx on public.cards (board_id, column_id, position);
