// Self-check for the achievement maths. Run: node src/pages/prod/achievements/achievements.check.mjs
import assert from 'node:assert/strict'
const a = await import('./achievements.js')

const roster = { 19: { id: 19, dex: 19, generation: 1, types: ['normal'], pastTypes: [] }, 10: { id: 10, dex: 10, generation: 1, types: ['bug'], pastTypes: [] }, 129: { id: 129, dex: 129, generation: 1, types: ['water'], pastTypes: [] } }
const run = { id: 'r', name: 'T', base_game: 'emerald', generation: 3, status: 'won', created_at: '2026-11-01T10:00:00Z', updated_at: '2026-11-10T10:00:00Z', randomized: true }
const e = (area, p1, p2, status, t) => ({ area, sort_order: 0, status, p1_pokemon_id: p1, p2_pokemon_id: p2, created_at: t, updated_at: t, p1_build: {}, p2_build: {} })
const encounters = [
  e('Starter', 10, 10, 'team', '2026-11-01T11:00:00Z'),
  e('Route 101', 19, 129, 'dead', '2026-11-02T03:00:00'),
  e('Route 102', 10, 19, 'box', '2026-11-03T12:00:00Z'),
]
const ctx = a.runContext({ run, encounters, rosterById: roster, families: {}, stats: {} })
const res = Object.fromEntries(a.evaluate(a.RUN_ACHIEVEMENTS, ctx).map((r) => [r.id, r]))
assert.equal(res['first-pair'].done, true)
assert.equal(res['first-pair'].at, '2026-11-01T11:00:00Z')
assert.equal(res.champions.done, true)
assert.equal(res['ride-or-die'].done, true)
assert.equal(res.flawless.done, true) // 1 death
assert.equal(res['twin-souls'].done, true) // both caught a Caterpie on Starter
assert.equal(res.joey.done, true)
assert.equal(res.splash.done, true)
assert.equal(res['class-bug-catcher'].have, 3)
assert.equal(res['first-blood'].done, true)
assert.equal(res.collector.done, false)
assert.equal(res.collector.have, 3)
// Whose fault: counted per player, the worst one is named.
const died = (fault, p1, p2, t) => ({ ...e('x' + t, p1, p2, 'dead', t), fault })
const guilty = [died('p2', 19, 10, '2026-11-01'), died('p2', 19, 129, '2026-11-03'), died('p1', 10, 19, '2026-11-02'), died(null, 10, 19, '2026-11-04')]
assert.deepEqual(a.blame(guilty, 2), { have: 2, goal: 2, at: '2026-11-03', who: 'p2', mons: [10, 129] })
assert.equal(a.blame([died(null, 1, 2, '2026-11-01')], 1).who, null)
// Sabotage: the better Pokémon (40+ base stats) was the other's; self-sabotage: it was their own.
const bst = { 19: { bst: 253 }, 10: { bst: 195 }, 129: { bst: 200 } }
const { sabotage } = await import('../../../soullink/rules.js')
assert.deepEqual([died('p1', 10, 19, 't'), died('p2', 10, 19, 't'), died('p1', 10, 129, 't'), died(null, 10, 19, 't'), died('p1', 10, 4, 't')].map((r) => sabotage(r, bst)), ['sabotage', 'self', null, null, null])
const own = Object.fromEntries(a.evaluate(a.RUN_ACHIEVEMENTS, { ...ctx, dead: [died('p2', 19, 10, '2026-11-01')], stats: bst }).map((r) => [r.id, r]))
assert.deepEqual([own.sabotage.done, own.sabotage.who, own['self-sabotage'].done], [true, 'p2', false])
const crime = (dead) => a.evaluate(a.RUN_ACHIEVEMENTS, { ...ctx, dead }).find((r) => r.id === 'partners-in-crime')
assert.equal(crime(guilty).done, true)
assert.equal(crime(guilty.slice(0, 2)).done, false)
const riv = Object.fromEntries(a.rivalry(ctx).map((r) => [r.id, r]))
assert.deepEqual(riv['bug-catcher'].per, { p1: 2, p2: 1 })
assert.equal(riv['bug-catcher'].holder, 'p1')
const all = a.evaluate(a.ALL_ACHIEVEMENTS, { runs: [run], ctxs: [ctx], families: {} })
assert.equal(all.find((r) => r.id === 'win-1').done, true)
assert.equal(all.find((r) => r.id === 'rando-1').done, true)
const s = a.score(a.evaluate(a.RUN_ACHIEVEMENTS, ctx))
assert.ok(s.points > 0 && s.points <= s.max)
assert.ok(a.rankFor(s).name)
console.log('achievement checks passed')
const meta = a.withMeta([{ id: 'x', done: true, at: '2026-01-01', tier: 'bronze' }, { id: 'y', done: false, tier: 'bronze' }, { id: 'z', done: false, never: true, tier: 'bronze' }])
assert.equal(meta.find((m) => m.id === 'meta-half').done, true) // 1 of 2 possible
assert.equal(meta.find((m) => m.id === 'meta-all').done, false)
console.log('meta checks passed')
// Saved unlocks stay unlocked with their first date; only new unlocks get saved.
const list = a.evaluate(a.RUN_ACHIEVEMENTS, ctx)
const { merged, fresh } = a.keepUnlocked(list, { collector: '2026-10-01T00:00:00Z', 'first-pair': '2026-10-02T00:00:00Z' }, 'r')
assert.equal(merged.find((m) => m.id === 'collector').done, true) // only 3 pairs now, but unlocked before
assert.equal(merged.find((m) => m.id === 'collector').at, '2026-10-01T00:00:00Z')
assert.ok(!fresh.some((f) => f.achievement_id === 'first-pair' || f.achievement_id === 'collector'))
assert.deepEqual(fresh.find((f) => f.achievement_id === 'champions'), { scope: 'r', achievement_id: 'champions', unlocked_at: run.updated_at })
console.log('unlock checks passed')
