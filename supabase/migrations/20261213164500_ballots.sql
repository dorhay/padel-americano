create table padel.ballots (
 player int primary key references padel.players,
 answers int[] not null check (
   array_ndims(answers)=1 and array_lower(answers,1)=1 and cardinality(answers)=7
   and array_position(answers,null) is null
   and 0 <= all(answers[1:6]) and 7 >= all(answers[1:6])
   and answers[7] between 46 and 91
   and answers[1] <> answers[2] and answers[1] <> answers[3]
   and answers[2] <> answers[3] and answers[4] <> all(answers[1:3])
 )
);
alter table padel.ballots enable row level security;
revoke all on padel.ballots from public, anon, authenticated;

create function public.predictions(passcode text default '', ballot int[] default null, prior int[] default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor int;
 board public.tournament;
 deadline constant timestamptz := '2026-12-13 21:00:00 Asia/Jerusalem';
 submitted int;
 closed boolean;
begin
 select player into actor from padel.players where code_hash=sha256(convert_to(passcode,'UTF8'));
 if actor is null and coalesce(passcode,'')<>'' then raise exception 'invalid code'; end if;
 select * into strict board from public.tournament where id=1 for update;
 select count(*) into submitted from padel.ballots;
 closed := submitted=8 or clock_timestamp()>=deadline;
 if ballot is not null then
   if actor is null or closed then raise exception 'closed'; end if;
   if prior is distinct from (select answers from padel.ballots where player=actor)
     then raise exception 'stale'; end if;
   insert into padel.ballots values(actor,ballot)
     on conflict(player) do update set answers=excluded.answers;
   update public.tournament set revision=revision+1 where id=1 returning * into board;
   select count(*) into submitted from padel.ballots;
   closed := submitted=8 or clock_timestamp()>=deadline;
 end if;
 return to_jsonb(board)||jsonb_build_object('me',actor,'closed',closed,'count',submitted,
   'entries',coalesce((select jsonb_agg(b order by player) from padel.ballots b
     where actor is not null and (closed or b.player=actor)), '[]'::jsonb));
end $$;
revoke all on function public.predictions from public;
grant execute on function public.predictions to anon, authenticated;

create or replace function public.americano(
  passcode text default '', action text default 'read',
  game_id int default null, points_in int default null,
  previous int default null, expected_revision bigint default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor padel.players;
  board public.tournament;

begin
  select * into actor from padel.players
    where code_hash = sha256(convert_to(passcode,'UTF8'));
  if actor.player is null and (passcode <> '' or action <> 'read') then
    raise exception 'invalid code';
  end if;
  -- Serialize edits and lock against the same row.
  select * into strict board from public.tournament where id=1 for update;

  if action <> 'read' then
    if actor.is_admin is not true then raise exception 'forbidden'; end if;
    if action='score' then
      if game_id is null or game_id not between 0 and 13 or points_in not between 0 and 13
        then raise exception 'invalid score'; end if;
      if board.scores[game_id+1] is distinct from previous then raise exception 'stale'; end if;
      board.scores[game_id+1] := points_in;
    elsif action='reset' and  expected_revision=board.revision then
      board.scores := array_fill(null::int,array[14]);
    else raise exception 'invalid operation'; end if;
  end if;
  if action <> 'read' then
    update public.tournament set locked=board.locked, scores=board.scores,
      revision=board.revision+1 where id=1 returning * into board;
  end if;
  return to_jsonb(board)||jsonb_build_object('me',actor.player,'admin',actor.is_admin,'picks','[]'::jsonb);
end $$;
