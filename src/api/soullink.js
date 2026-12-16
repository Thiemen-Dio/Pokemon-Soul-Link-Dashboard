// Reading and saving Soul Link runs in Supabase.
import { supabase } from './supabase.js'

function check({ data, error }) {
  if (error) throw new Error(error.message)
  return data
}

function db() {
  if (!supabase) throw new Error('Supabase is not configured (see .env)')
  return supabase
}

/** All versions of a run, v1 first (see migration 006). Just the run itself when it has only one. */
export const versionsOf = (run, runs) => runs.filter((r) => r.id === run.id || (r.series_id && r.series_id === run.series_id)).sort((a, b) => a.version - b.version)

/**
 * Every run this account may see: its own, or everyone's for an admin (see migration 005). Added to each:
 * mine = the logged-in player owns it or is its partner, newest = its last version, title = its name, with "v2" unless it is the only try.
 */
export async function getRuns() {
  const runs = check(await db().from('runs').select('*').order('created_at', { ascending: true }))
  const me = await getMyId()
  return runs.map((r) => {
    const versions = versionsOf(r, runs)
    return { ...r, mine: !!me && [r.owner_id, r.partner_id].includes(me), newest: versions.at(-1).id === r.id, title: versions.length > 1 || r.version > 1 ? `${r.name} v${r.version}` : r.name }
  })
}

/** The run in a link: by id, or by name for links from before runs had their own link (your own run first, newest version). */
export function findRun(runs, key) {
  const named = runs.filter((r) => r.newest && r.name.toLowerCase() === key?.toLowerCase())
  return runs.find((r) => r.id === key) ?? named.find((r) => r.mine) ?? named[0]
}

/** The nicknames the starters had last, in the newest version that named them: { p1_nickname, p2_nickname }, or null. */
export async function getStarterNames(versions) {
  const rows = check(await db().from('encounters').select('run_id, p1_nickname, p2_nickname').eq('area', 'Starter').in('run_id', versions.map((v) => v.id)))
  const last = [...versions].reverse().map((v) => rows.find((r) => r.run_id === v.id)).find((r) => r?.p1_nickname || r?.p2_nickname)
  return last ? { p1_nickname: last.p1_nickname || last.p2_nickname, p2_nickname: last.p2_nickname || last.p1_nickname } : null
}

/**
 * Start a run's next version, with the starters' nicknames filled in (see getStarterNames).
 * Returns its id (or the newest version's, if your partner was first), null when the run isn't yours.
 */
export async function newVersion(runId, starterNames) {
  const id = check(await db().rpc('new_version', { run: runId }))
  // ignoreDuplicates: your partner may have started it and filled in a starter already.
  if (id && starterNames) check(await db().from('encounters').upsert({ run_id: id, area: 'Starter', sort_order: 10, ...starterNames }, { onConflict: 'run_id,area', ignoreDuplicates: true }))
  return id
}

/** Become a run's partner with its invite code. Returns the run id, or null when the link is wrong or used. */
export async function joinRun(code) {
  return check(await db().rpc('join_run', { code }))
}

/** The team strip for OBS, readable without a login through the run's secret key. null = no such key. */
export async function getOverlay(key) {
  return check(await db().rpc('overlay', { key }))
}

export async function createRun(fields) {
  return check(await db().from('runs').insert(fields).select().single())
}

export async function updateRun(id, fields) {
  return check(await db().from('runs').update(fields).eq('id', id).select().single())
}

export async function getEncounters(runId) {
  return check(
    await db().from('encounters').select('*').eq('run_id', runId).order('sort_order', { ascending: true }),
  )
}

/** The deaths in these runs, only what the blame score needs: [{ fault, p1_pokemon_id, p2_pokemon_id }]. */
export async function getDeaths(runIds) {
  return runIds.length ? check(await db().from('encounters').select('fault, p1_pokemon_id, p2_pokemon_id').eq('status', 'dead').in('run_id', runIds)) : []
}

/**
 * Save changes to one area (one linked pair). Creates the row the first time.
 * Only the given fields are written, so two quick edits never overwrite each other.
 */
export async function saveEncounter(runId, area, sortOrder, changes) {
  const fields = { run_id: runId, area, sort_order: sortOrder, ...changes }
  for (const k of ['p1_nickname', 'p2_nickname']) if (k in fields) fields[k] = fields[k] || null
  return check(
    await db().from('encounters').upsert(fields, { onConflict: 'run_id,area' }).select().single(),
  )
}

/** Move a saved encounter to another area's row: { id (null when never saved), area, sort_order }. */
export async function moveEncounter(id, target) {
  // One row per area, so an empty (skipped) one goes first. If your partner just filled it in it stays, and the move fails.
  if (target.id) check(await db().from('encounters').delete().eq('id', target.id).is('p1_pokemon_id', null).is('p2_pokemon_id', null))
  return check(await db().from('encounters').update({ area: target.area, sort_order: target.sort_order }).eq('id', id).select().single())
}

export async function deleteEncounter(id) {
  check(await db().from('encounters').delete().eq('id', id))
}

/** Both players' randomizer logs for a run: { p1: { file, sets, evos } | undefined, p2: … }. */
export async function getRandomizerLogs(runId) {
  const rows = check(await db().from('randomizer_logs').select('player, file, data').eq('run_id', runId))
  return Object.fromEntries(rows.map((r) => [r.player, { file: r.file, ...r.data }]))
}

/** Save (log = { file, sets, evos }) or remove (log = null) one player's log. */
export async function saveRandomizerLog(runId, player, log) {
  if (!log) return check(await db().from('randomizer_logs').delete().eq('run_id', runId).eq('player', player))
  const { file, ...data } = log
  check(await db().from('randomizer_logs').upsert({ run_id: runId, player, file, data, updated_at: new Date().toISOString() }))
}

/** Achievements already unlocked: { [scope]: { [achievementId]: unlockedAt } }. Scope is a run id, or an account id for a career. */
export async function getUnlocks() {
  const rows = check(await db().from('achievement_unlocks').select('*'))
  const out = {}
  for (const r of rows) (out[r.scope] ??= {})[r.achievement_id] = r.unlocked_at
  return out
}

/** The logged-in account's id: the scope of its career unlocks. */
export async function getMyId() {
  const { data } = await db().auth.getSession()
  return data.session?.user.id
}

/** Record new unlocks; ones already saved keep their first date. */
export async function saveUnlocks(rows) {
  if (rows.length) check(await db().from('achievement_unlocks').upsert(rows, { onConflict: 'scope,achievement_id', ignoreDuplicates: true }))
}

export async function getHallOfFame() {
  return check(await db().from('hall_of_fame').select('*').order('entered_at', { ascending: true }))
}

export async function enterHallOfFame(entry) {
  return check(await db().from('hall_of_fame').insert(entry).select().single())
}

/** Call onChange whenever anyone changes this run's encounters or the runs list. */
export function subscribeToRun(runId, onChange) {
  if (!supabase) return () => {}
  const channel = supabase
    .channel(`run-${runId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'encounters', filter: `run_id=eq.${runId}` }, onChange)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'runs' }, onChange)
    .subscribe()
  return () => supabase.removeChannel(channel)
}

/** Call onChange when either player uploads or removes a randomizer log for this run. */
export function subscribeToLogs(runId, onChange) {
  if (!supabase) return () => {}
  const channel = supabase
    .channel(`logs-${runId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'randomizer_logs', filter: `run_id=eq.${runId}` }, onChange)
    .subscribe()
  return () => supabase.removeChannel(channel)
}
