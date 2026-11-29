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

export async function getRuns() {
  return check(await db().from('runs').select('*').order('created_at', { ascending: true }))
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

/** Achievements already unlocked: { [scope]: { [achievementId]: unlockedAt } }. Scope is a run id or 'career'. */
export async function getUnlocks() {
  const rows = check(await db().from('achievement_unlocks').select('*'))
  const out = {}
  for (const r of rows) (out[r.scope] ??= {})[r.achievement_id] = r.unlocked_at
  return out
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
