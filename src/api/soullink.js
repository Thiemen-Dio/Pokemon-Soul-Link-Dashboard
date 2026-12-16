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

/** Add mine: true when the logged-in player owns the run or is its partner. Admins also get other people's runs. */
async function markMine(runs) {
  const me = await getMyId()
  return runs.map((r) => ({ ...r, mine: !!me && [r.owner_id, r.partner_id].includes(me) }))
}

/** Every run this account may see: its own, or everyone's for an admin (see migration 005). */
export async function getRuns() {
  return markMine(check(await db().from('runs').select('*').order('created_at', { ascending: true })))
}

/** The run in a link: by id, or by name for links from before runs had their own link (your own run first). */
export function findRun(runs, key) {
  const named = runs.filter((r) => r.name.toLowerCase() === key?.toLowerCase())
  return runs.find((r) => r.id === key) ?? named.find((r) => r.mine) ?? named[0]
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
  return (await markMine([check(await db().from('runs').update(fields).eq('id', id).select().single())]))[0]
}

export async function getEncounters(runId) {
  return check(
    await db().from('encounters').select('*').eq('run_id', runId).order('sort_order', { ascending: true }),
  )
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
