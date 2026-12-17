// Checks the access rules (migration 005) and run versions (006) on a throwaway in-memory Postgres (never the real database).
// Run: npm i --no-save @electric-sql/pglite && node supabase/own-runs.check.mjs supabase/migrations
import { PGlite } from '@electric-sql/pglite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const dir = process.argv[2]
const mig = (f) => readFileSync(`${dir}/${f}`, 'utf8')
const db = new PGlite()
await db.exec(`create role anon; create role authenticated; create schema auth; grant usage on schema auth to anon, authenticated;
create table auth.users(id uuid primary key, email text);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
create publication supabase_realtime;
alter default privileges in schema public grant all on tables to anon, authenticated;`)
await db.exec(mig('001_soul_link_tables.sql')); await db.exec(mig('002_logins_and_run_extras.sql'))
await db.exec(mig('003_mon_builds.sql')); await db.exec(mig('004_skipped_status.sql'))
// The three tables that exist live but have no migration file, with their live policies.
await db.exec(`create table randomizer_logs(run_id uuid references runs(id) on delete cascade, player text, file text not null, data jsonb not null, updated_at timestamptz default now(), primary key(run_id,player));
create table achievement_unlocks(scope text, achievement_id text, unlocked_at timestamptz default now(), primary key(scope,achievement_id));
create table hall_of_fame(run_id uuid primary key references runs(id) on delete cascade, entered_at timestamptz default now(), team jsonb not null, stats jsonb not null default '{}', note text);`)
for (const t of ['randomizer_logs','achievement_unlocks','hall_of_fame']) await db.exec(`alter table ${t} enable row level security;
create policy "everyone reads" on ${t} for select to anon, authenticated using (true);
create policy "players write" on ${t} for all to authenticated using (is_player()) with check (is_player());`)
const U = { admin: '00000000-0000-0000-0000-00000000000a', ann: '00000000-0000-0000-0000-00000000000b', bob: '00000000-0000-0000-0000-00000000000c', eve: '00000000-0000-0000-0000-00000000000d' }
for (const [n, id] of Object.entries(U)) await db.query('insert into auth.users values ($1,$2)', [id, `${n}@x.nl`])
await db.exec(`insert into allowed_players values ('admin@x.nl'),('ann@x.nl');
insert into runs(name,base_game,generation) values ('JetBlack','black-white',5);
insert into encounters(run_id,area) select id,'Route 1' from runs;
insert into achievement_unlocks values ('career','win-1');`)
await db.exec(mig('005_own_runs.sql')); await db.exec(mig('005_own_runs.sql')) // twice: safe to repeat
for (const line of mig('005_own_runs.sql').split('\n').filter((l) => /^--\s+update /.test(l))) await db.exec(line.replace(/^--\s+/, '').replaceAll('you@example.com', 'admin@x.nl'))

await db.exec(mig('006_run_versions.sql')); await db.exec(mig('006_run_versions.sql'))
await db.exec(mig('007_death_fault.sql')); await db.exec(mig('007_death_fault.sql'))
await db.exec(mig('008_paused_status.sql')); await db.exec(mig('008_paused_status.sql'))

const as = async (who, sql, params = []) => {
  await db.exec(`set role ${who ? 'authenticated' : 'anon'}`)
  await db.query(`select set_config('request.jwt.claims',$1,false)`, [who ? JSON.stringify({ sub: U[who], email: `${who}@x.nl` }) : ''])
  try { return (await db.query(sql, params)).rows } finally { await db.exec('reset role') }
}
const denied = (p) => assert.rejects(p, /row-level security|permission denied/)
let n = 0; const ok = async (name, f) => { await f(); n++; console.log('ok  ' + name) }
let run
await ok('player creates a run and gets it back', async () => { [run] = await as('ann', `insert into runs(name,base_game,generation) values ('JetBlack','black-white',5) returning *`); assert.equal(run.owner_id, U.ann) })
await ok('player saves an area twice (upsert)', async () => { for (const s of ['team', 'dead']) await as('ann', `insert into encounters(run_id,area,status,p1_pokemon_id) values ($1,'Route 1',$2,25) on conflict (run_id,area) do update set status=excluded.status returning *`, [run.id, s]) })
await ok('player sees only own run', async () => { assert.deepEqual((await as('ann', 'select id from runs')).map((r) => r.id), [run.id]); assert.equal((await as('ann', 'select * from encounters')).length, 1) })
await ok('stranger with account sees nothing, cannot write or create', async () => {
  for (const t of ['runs', 'encounters', 'randomizer_logs', 'achievement_unlocks', 'hall_of_fame']) assert.equal((await as('eve', `select * from ${t}`)).length, 0)
  assert.equal((await as('eve', `update runs set name='x' returning id`)).length, 0)
  assert.equal((await as('eve', `delete from runs returning id`)).length, 0)
  await denied(as('eve', `insert into encounters(run_id,area) values ($1,'Hack')`, [run.id]))
  await denied(as('eve', `insert into randomizer_logs values ($1,'p1','f','{}')`, [run.id]))
  await denied(as('eve', `insert into hall_of_fame(run_id,team) values ($1,'[]')`, [run.id]))
  await denied(as('eve', `insert into achievement_unlocks values ($1,'x')`, [run.id]))
  await denied(as('eve', `insert into achievement_unlocks values ($1,'x')`, [U.ann]))
  await denied(as('eve', `insert into runs(name,base_game,generation) values ('x','emerald',3)`))
})
await ok('not logged in: every table closed', async () => { for (const t of ['runs', 'encounters', 'randomizer_logs', 'achievement_unlocks', 'hall_of_fame', 'allowed_players']) await denied(as(null, `select * from ${t}`)) })
await ok('nobody can read the player list or make themselves admin', async () => { assert.equal((await as('ann', 'select * from allowed_players')).length, 0); assert.equal((await as('ann', 'update allowed_players set is_admin=true returning 1')).length, 0); assert.equal((await as('ann', 'select is_admin() a'))[0].a, false) })
await ok('wrong invite code does nothing', async () => assert.equal((await as('bob', `select join_run(gen_random_uuid()) id`))[0].id, null))
await ok('owner opening own invite does not use it up', async () => { assert.equal((await as('ann', 'select join_run($1) id', [run.invite_code]))[0].id, run.id); assert.equal((await as('ann', 'select partner_id from runs'))[0].partner_id, null) })
await ok('partner joins, sees and edits', async () => { assert.equal((await as('bob', 'select join_run($1) id', [run.invite_code]))[0].id, run.id); assert.equal((await as('bob', `update runs set rules='{"a":1}' where id=$1 returning *`, [run.id])).length, 1); assert.equal((await as('bob', `update encounters set status='team' returning id`)).length, 1); await as('bob', `insert into randomizer_logs values ($1,'p2','f','{}')`, [run.id]) })
await ok('invite works once', async () => { assert.equal((await as('eve', 'select join_run($1) id', [run.invite_code]))[0].id, null); assert.equal((await as('eve', 'select * from runs')).length, 0) })
await ok('partner cannot take over or delete the run', async () => { await denied(as('bob', `update runs set owner_id=$1`, [U.bob])); assert.equal((await as('bob', 'delete from runs returning id')).length, 0) })
await ok('nobody can create a run in another name', async () => denied(as('ann', `insert into runs(name,base_game,generation,owner_id) values ('x','emerald',3,$1)`, [U.eve])))
await ok('admin sees and edits everything', async () => { assert.equal((await as('admin', 'select * from runs')).length, 2); assert.equal((await as('admin', `update encounters set status='box' where run_id=$1 returning id`, [run.id])).length, 1); assert.equal((await as('admin', `update runs set notes='hi' where id=$1 returning id`, [run.id])).length, 1); assert.equal((await as('admin', 'select * from randomizer_logs')).length, 1) })
await ok('old runs and career went to the admin', async () => { assert.equal((await as('admin', 'select * from runs where owner_id=$1', [U.admin])).length, 1); assert.equal((await as('admin', 'select * from achievement_unlocks where scope=$1', [U.admin])).length, 1) })
await ok('career is personal', async () => { await as('ann', `insert into achievement_unlocks values ($1,'runs-3') on conflict do nothing`, [U.ann]); assert.equal((await as('bob', 'select * from achievement_unlocks')).length, 0) })
await ok('overlay works without login, only with the key, without secrets', async () => {
  await as('ann', `update encounters set status='team'`)
  const o = (await as(null, 'select overlay($1) o', [run.overlay_key]))[0].o
  assert.deepEqual(Object.keys(o).sort(), ['dead', 'name', 'player1_name', 'player2_name', 'team']); assert.equal(o.team.length, 1)
  assert.equal((await as(null, 'select overlay($1) o', [run.id]))[0].o, null)
  await denied(as(null, 'select join_run($1)', [run.invite_code]))
})
// ---- versions (migration 006) ----
let v2
await ok('every existing run is version 1 of its own series', async () => { const r = await as('admin', 'select version, series_id from runs'); assert.ok(r.every((x) => x.version === 1)); assert.equal(new Set(r.map((x) => x.series_id)).size, r.length) })
await ok('stranger and visitor cannot start a version', async () => { assert.equal((await as('eve', 'select new_version($1) id', [run.id]))[0].id, null); await denied(as(null, 'select new_version($1)', [run.id])) })
await ok('partner starts v2: same names, rules, owner and partner, nothing in it, v1 kept as lost', async () => {
  const before = (await as('ann', 'select * from encounters where run_id=$1', [run.id])).length
  const id = (await as('bob', 'select new_version($1) id', [run.id]))[0].id
  const all = await as('ann', 'select * from runs order by version'); v2 = all[1]
  assert.equal(all.length, 2); assert.equal(v2.id, id); assert.equal(v2.version, 2); assert.equal(v2.series_id, all[0].series_id)
  for (const k of ['name', 'base_game', 'generation', 'player1_name', 'owner_id', 'partner_id']) assert.equal(v2[k], all[0][k])
  assert.deepEqual(v2.rules, all[0].rules); assert.deepEqual(all.map((r) => r.status), ['lost', 'active']); assert.notEqual(v2.invite_code, all[0].invite_code)
  assert.equal((await as('ann', 'select * from encounters where run_id=$1', [v2.id])).length, 0)
  assert.equal((await as('ann', 'select * from encounters where run_id=$1', [run.id])).length, before)
})
await ok('both players pressing the button gives one v2', async () => { assert.equal((await as('ann', 'select new_version($1) id', [run.id]))[0].id, v2.id); assert.equal((await as('ann', 'select id from runs')).length, 2) })
await ok('each version has its own logs and areas', async () => { await as('ann', `insert into randomizer_logs values ($1,'p2','new','{}')`, [v2.id]); await as('ann', `insert into encounters(run_id,area,status,p1_pokemon_id) values ($1,'Route 1','team',1)`, [v2.id]); assert.equal((await as('bob', 'select * from randomizer_logs')).length, 2) })
await ok('stranger still sees nothing, website cannot set versions', async () => { assert.equal((await as('eve', 'select * from runs')).length, 0); await denied(as('ann', 'update runs set version=9')); await denied(as('ann', 'update runs set series_id=gen_random_uuid()')) })
await ok('the old overlay link shows the newest version', async () => { const o = (await as(null, 'select overlay($1) o', [run.overlay_key]))[0].o; assert.deepEqual(o.team.map((t) => t.p1_pokemon_id), [1]); assert.equal((await as(null, 'select overlay(gen_random_uuid()) o'))[0]?.o ?? null, null) })
await ok('an old invite joins every version and opens the newest', async () => {
  const [a] = await as('ann', `insert into runs(name,base_game,generation) values ('Solo','emerald',3) returning *`)
  const b = (await as('ann', 'select new_version($1) id', [a.id]))[0].id
  assert.equal((await as('bob', 'select join_run($1) id', [a.invite_code]))[0].id, b)
  assert.equal((await as('bob', `select id from runs where name='Solo'`)).length, 2)
  assert.equal((await as('eve', 'select join_run($1) id', [(await as('ann', 'select invite_code c from runs where id=$1', [b]))[0].c]))[0].id, null)
})
await ok('both players can say whose fault a death was, only p1 or p2', async () => {
  for (const [who, fault] of [['ann', 'p2'], ['bob', 'p1'], ['ann', null]]) assert.equal((await as(who, `update encounters set fault=$2 where run_id=$1 and area='Route 1' returning fault`, [v2.id, fault]))[0].fault, fault)
  await assert.rejects(as('ann', `update encounters set fault='nobody' where run_id=$1`, [v2.id]))
})
await ok('both players can pause a run and go on again, no other status', async () => {
  for (const [who, status] of [['bob', 'paused'], ['ann', 'active']]) assert.equal((await as(who, 'update runs set status=$2 where id=$1 returning status', [v2.id, status]))[0].status, status)
  await assert.rejects(as('ann', `update runs set status='sleeping' where id=$1`, [v2.id]))
})
console.log(`${n} checks passed`)
