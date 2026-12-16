-- Soul Link dashboard: everyone has their own runs.
-- A run belongs to its owner (who made it) and one partner (who joined with the invite link).
-- Only those two and admins can see or change it. The stream overlay reads one run's team
-- through its secret key, without a login.
-- Safe to run more than once.

-- 1. Who may create runs (allowed_players) can also be an admin.
alter table public.allowed_players add column if not exists is_admin boolean not null default false;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.allowed_players
    where is_admin and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- 2. Whose run it is. Deleting an account keeps the run (admins can still reach it).
alter table public.runs
  add column if not exists owner_id    uuid default auth.uid() references auth.users (id) on delete set null,
  add column if not exists partner_id  uuid references auth.users (id) on delete set null,
  add column if not exists invite_code uuid not null default gen_random_uuid() unique,
  add column if not exists overlay_key uuid not null default gen_random_uuid() unique;

-- 3. Nothing is readable without a login any more.
revoke all on public.runs, public.encounters, public.randomizer_logs,
  public.achievement_unlocks, public.hall_of_fame, public.allowed_players from anon;

-- Owner, partner, invite code and overlay key can't be set through the website, only by the
-- defaults above and join_run below. Otherwise a partner could take over a run.
revoke insert, update on public.runs from authenticated;
grant insert (name, base_game, generation, randomized, player1_name, player2_name, status, notes, rules),
      update (name, base_game, generation, randomized, player1_name, player2_name, status, notes, rules)
  on public.runs to authenticated;

drop policy if exists "everyone reads" on public.runs;
drop policy if exists "players write" on public.runs;
drop policy if exists "see own runs" on public.runs;
create policy "see own runs" on public.runs for select to authenticated
  using ((select auth.uid()) in (owner_id, partner_id) or (select public.is_admin()));
drop policy if exists "change own runs" on public.runs;
create policy "change own runs" on public.runs for update to authenticated
  using ((select auth.uid()) in (owner_id, partner_id) or (select public.is_admin()));
drop policy if exists "players create runs" on public.runs;
create policy "players create runs" on public.runs for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select public.is_player()));
drop policy if exists "owner deletes run" on public.runs;
create policy "owner deletes run" on public.runs for delete to authenticated
  using (owner_id = (select auth.uid()) or (select public.is_admin()));

-- Everything inside a run follows the run: if you can see the run, you can read and change it.
-- (The look-up in runs goes through the rules above.)
do $$
declare t text;
begin
  foreach t in array array['encounters', 'randomizer_logs', 'hall_of_fame'] loop
    execute format('drop policy if exists "everyone reads" on public.%I', t);
    execute format('drop policy if exists "players write" on public.%I', t);
    execute format('drop policy if exists "follows the run" on public.%I', t);
    execute format('create policy "follows the run" on public.%I for all to authenticated
      using (exists (select 1 from public.runs r where r.id = run_id))
      with check (exists (select 1 from public.runs r where r.id = run_id))', t);
  end loop;
end;
$$;

-- Achievements: scope is a run's id, or a player's account id for their career.
drop policy if exists "everyone reads" on public.achievement_unlocks;
drop policy if exists "players write" on public.achievement_unlocks;
drop policy if exists "own career or run" on public.achievement_unlocks;
create policy "own career or run" on public.achievement_unlocks for all to authenticated
  using (scope = (select auth.uid())::text or exists (select 1 from public.runs r where r.id::text = scope))
  with check (scope = (select auth.uid())::text or exists (select 1 from public.runs r where r.id::text = scope));

-- 4. Joining with an invite link: fills the partner spot once. Returns the run's id, or null when
--    the code is wrong or the spot is taken. Owner and partner can open the link again.
create or replace function public.join_run(code uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare found_id uuid;
begin
  update public.runs set partner_id = auth.uid()
    where invite_code = code and partner_id is null and owner_id is distinct from auth.uid();
  select id into found_id from public.runs
    where invite_code = code and auth.uid() in (owner_id, partner_id);
  return found_id;
end;
$$;
revoke execute on function public.join_run(uuid) from public, anon;
grant execute on function public.join_run(uuid) to authenticated;

-- 5. Stream overlay (OBS has no login): only the team strip of the run with this key.
create or replace function public.overlay(key uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'name', r.name, 'player1_name', r.player1_name, 'player2_name', r.player2_name,
    'dead', (select count(*) from public.encounters e where e.run_id = r.id and e.status = 'dead'),
    'team', coalesce((select json_agg(json_build_object('id', e.id, 'area', e.area,
              'p1_pokemon_id', e.p1_pokemon_id, 'p2_pokemon_id', e.p2_pokemon_id) order by e.sort_order)
            from public.encounters e where e.run_id = r.id and e.status = 'team'), '[]'::json))
  from public.runs r where r.overlay_key = key;
$$;
revoke execute on function public.overlay(uuid) from public;
grant execute on function public.overlay(uuid) to anon, authenticated;

-- 6. Once, by hand, with the admin's own e-mail: make them admin and give them the runs and
--    career unlocks from before this update.
--   update public.allowed_players set is_admin = true where email = 'you@example.com';
--   update public.runs set owner_id = (select id from auth.users where email = 'you@example.com') where owner_id is null;
--   update public.achievement_unlocks set scope = (select id::text from auth.users where email = 'you@example.com') where scope = 'career';
