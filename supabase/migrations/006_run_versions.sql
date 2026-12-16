-- Soul Link dashboard: versions of a run. After a failed try you start the next version: same name, game,
-- rules and partner, with its own encounters and randomizer logs. The old version is kept.
-- Every version is its own row in runs; versions of one run share a series_id.
-- Safe to run more than once. Nothing existing changes, except that every run becomes version 1.

alter table public.runs
  add column if not exists series_id uuid not null default gen_random_uuid(),
  add column if not exists version integer not null default 1;
create unique index if not exists runs_series_version on public.runs (series_id, version);
-- series_id and version aren't in the insert/update rights of migration 005, so the website can't set them.

-- Start the next version. Returns its id, the newest version's id when that one was already started
-- (both players pressing the button gives one new version), or null when the run isn't yours.
create or replace function public.new_version(run uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  old public.runs;
  new_id uuid;
begin
  select * into old from public.runs
    where id = run and (auth.uid() = owner_id or auth.uid() = partner_id or public.is_admin()) for update;
  if not found then return null; end if;
  select id into new_id from public.runs where series_id = old.series_id and version > old.version order by version desc limit 1;
  if found then return new_id; end if;
  update public.runs set status = 'lost' where id = old.id and status = 'active';
  insert into public.runs (name, base_game, generation, randomized, player1_name, player2_name, rules, owner_id, partner_id, series_id, version)
    values (old.name, old.base_game, old.generation, old.randomized, old.player1_name, old.player2_name, old.rules, old.owner_id, old.partner_id, old.series_id, old.version + 1)
    returning id into new_id;
  return new_id;
end;
$$;
revoke execute on function public.new_version(uuid) from public, anon;
grant execute on function public.new_version(uuid) to authenticated;

-- An invite link joins every version of the run, and opens the newest.
create or replace function public.join_run(code uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  series uuid;
  found_id uuid;
begin
  select series_id into series from public.runs where invite_code = code;
  update public.runs set partner_id = auth.uid()
    where series_id = series and partner_id is null and owner_id is distinct from auth.uid();
  select id into found_id from public.runs
    where series_id = series and auth.uid() in (owner_id, partner_id) order by version desc limit 1;
  return found_id;
end;
$$;

-- The overlay link of any version shows the newest one, so OBS keeps working after a new version.
create or replace function public.overlay(key uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'name', r.name, 'player1_name', r.player1_name, 'player2_name', r.player2_name,
    'dead', (select count(*) from public.encounters e where e.run_id = r.id and e.status = 'dead'),
    'team', coalesce((select json_agg(json_build_object('id', e.id, 'area', e.area,
              'p1_pokemon_id', e.p1_pokemon_id, 'p2_pokemon_id', e.p2_pokemon_id) order by e.sort_order)
            from public.encounters e where e.run_id = r.id and e.status = 'team'), '[]'::json))
  from public.runs r
  where r.series_id = (select k.series_id from public.runs k where k.overlay_key = key)
  order by r.version desc limit 1;
$$;
