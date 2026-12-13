create schema if not exists padel;
revoke all on schema padel from public, anon, authenticated;

create table if not exists padel.players (
  player int primary key check (player between 0 and 7),
  code_hash bytea unique not null,
  is_admin boolean not null default false
);
create table if not exists padel.picks (
  player int references padel.players,
  game int check (game between 0 and 13),
  points int not null check (points between 0 and 13),
  primary key (player, game)
);
create table if not exists public.tournament (
  id int primary key check (id = 1),
  locked boolean not null default false,
  scores int[] not null default array_fill(null::int, array[14]),
  revision bigint not null default 0
);
insert into public.tournament(id) values (1) on conflict do nothing;
alter table padel.players enable row level security;
alter table padel.picks enable row level security;
alter table public.tournament enable row level security;
revoke all on public.tournament from public, anon, authenticated;
grant select on public.tournament to anon, authenticated;
drop policy if exists scoreboard on public.tournament;
create policy scoreboard on public.tournament for select to anon, authenticated using (true);
do $$
begin
  if not exists (select from pg_publication_tables where pubname='supabase_realtime'
    and schemaname='public' and tablename='tournament') then
    alter publication supabase_realtime add table public.tournament;
  end if;
end $$;

-- Only this function may access private data. The code determines the actor.
create or replace function public.americano(
  passcode text default '', action text default 'read',
  game_id int default null, points_in int default null,
  previous int default null, expected_revision bigint default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor padel.players;
  board public.tournament;
  old_pick int;
begin
  select * into actor from padel.players
    where code_hash = sha256(convert_to(passcode,'UTF8'));
  if actor.player is null and (passcode <> '' or action <> 'read') then
    raise exception 'invalid code';
  end if;
  -- Serialize edits and lock against the same row.
  select * into strict board from public.tournament where id=1 for update;
  if action in ('pick','score') and
    (game_id is null or game_id not between 0 and 13 or points_in not between 0 and 13)
  then raise exception 'invalid score'; end if;
  if action = 'pick' then
    if board.locked then raise exception 'locked'; end if;
    select points into old_pick from padel.picks where player=actor.player and game=game_id;
    if old_pick is distinct from previous then raise exception 'stale'; end if;
    if points_in is null then
      delete from padel.picks where player=actor.player and game=game_id;
    else
      insert into padel.picks values(actor.player,game_id,points_in)
        on conflict(player,game) do update set points=excluded.points;
    end if;
  elsif action <> 'read' then
    if actor.is_admin is not true then raise exception 'forbidden'; end if;
    if action='lock' then
      board.locked := true;
    elsif action='score' and board.locked then
      if board.scores[game_id+1] is distinct from previous then raise exception 'stale'; end if;
      board.scores[game_id+1] := points_in;
    elsif action='reset' and board.locked and expected_revision=board.revision then
      board.scores := array_fill(null::int,array[14]);
    else raise exception 'invalid operation'; end if;
  end if;
  if action <> 'read' then
    update public.tournament set locked=board.locked, scores=board.scores,
      revision=board.revision+1 where id=1 returning * into board;
  end if;
  return to_jsonb(board) || jsonb_build_object(
    'me',actor.player,'admin',actor.is_admin,
    'picks',coalesce((select jsonb_agg(p) from padel.picks p
      where p.player=actor.player or (board.locked and actor.player is not null)), '[]'::jsonb)
  );
end $$;
revoke all on function public.americano from public;
grant execute on function public.americano to anon, authenticated;
