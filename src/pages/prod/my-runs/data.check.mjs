// Self-check for the My runs helpers. Run: node src/pages/prod/my-runs/data.check.mjs
import assert from 'node:assert/strict'
const d = await import('./data.js')
assert.equal(d.locationSlug('Route 1', 5), 'unova-route-1')
assert.equal(d.locationSlug('Route 101', 3), 'hoenn-route-101')
assert.equal(d.locationSlug('Pinwheel Forest', 5), 'pinwheel-forest')
assert.equal(d.locationSlug("Mt. Pyre", 3), 'mt-pyre')
assert.equal(d.locationSlug('Victory Road', 5), 'unova-victory-road')
assert.equal(d.versionOf('black-white'), 'black')
assert.equal(d.versionOf('emerald'), 'emerald')
assert.equal(d.timeAgo(new Date(Date.now() - 3 * 3600e3).toISOString()), '3 hours ago')
assert.equal(d.timeAgo(new Date(Date.now() - 5 * 60e3).toISOString()), '5 min ago')
const list = [{ area: 'R1', status: 'team', p1_pokemon_id: 1, p2_pokemon_id: 4 }]
assert.equal(d.catches(list).length, 2)
console.log('all checks passed')

// Randomizer log: one Pokémon per line, "Lv4" or "Lvs 2-4", Route 1 ≠ Route 10.
const log = `--Trainers Pokemon--
x
--Wild Pokemon--
Set #1 - Route 1 Grass/Cave (rate=20)
Lillipup Lv4             HP 45  ATK 60
Nidoran♀ Lvs 2-4         HP 55  ATK 47

Set #2 - Route 10 Grass/Cave (rate=20)
Mr. Mime Lv30            HP 40

--In-Game Trades--
Patrat Lv9`
const sets = d.parseRandomizerLog(log)
assert.equal(sets.length, 2)
assert.deepEqual(sets[0].mons[1], { name: 'Nidoran♀', min: 2, max: 4 })
assert.equal(d.logSetsFor('Route 1', sets).length, 1)
const roster = [{ id: 506, dex: 506, name: 'lillipup' }, { id: 29, dex: 29, name: 'nidoran-f' }, { id: 122, dex: 122, name: 'mr-mime' }]
assert.deepEqual(d.logEncounters('Route 1', sets, roster).map((m) => m.id).sort(), [29, 506])
assert.equal(d.logEncounters('Route 10', sets, roster)[0].where, 'Grass/Cave')
console.log('log checks passed')

// One area = one encounter: surfing and fishing on Route 1 belong to Route 1, and say so.
const routes = d.parseRandomizerLog(`--Wild Pokemon--
Set #1 - ROUTE 1 Grass/Cave (rate=20)
Lillipup Lv4             HP 45
Set #2 - ROUTE 1 Surfing (rate=4)
Lillipup Lvs 20-30       HP 45
Mr. Mime Lv5             HP 40
Set #3 - ROUTE 10 Old Rod (rate=4)
Mr. Mime Lv5             HP 40
Set #4 - Route 30 Night Fishing Replacement (rate=4)
Set #5 - Route 30 Morning Grass/Cave (rate=4)
Set #6 - Route 3 / Kala’e Bay, Table 1 (Day) (rate=4)`)
assert.deepEqual(d.logAreas(routes), ['ROUTE 1', 'ROUTE 10', 'Route 30', 'Route 3 / Kala’e Bay'])
const [mime, lillipup] = d.logEncounters('Route 1', routes, roster)
assert.deepEqual(lillipup.spots, { 'Grass/Cave': { min: 4, max: 4 }, Surfing: { min: 20, max: 30 } })
assert.equal(mime.where, 'Surfing')
console.log('one encounter per route passed')

// Randomized base stats and abilities, per player's own log.
const monLog = { mons: d.parseLogMons(`--Pokemon Base Stats & Types--
NUM|NAME      |TYPE             |  HP| ATK| DEF|SATK|SDEF| SPD|ABILITY1    |ABILITY2    |ITEM
  1|Bulbasaur    |GRASS/POISON     |  88|  11|  39|  78|  42|  61|ARENA TRAP  |-------     |
122|Mr. Mime     |PSYCHIC          |  40|  45|  65| 100| 120|  90|SOUNDPROOF  |COMPOUNDEYES|LEPPA BERRY (5%)

--Removing Impossible Evolutions--`) }
const bulba = { id: 1, name: 'bulbasaur' }
assert.deepEqual(d.logMon(monLog, { id: 122, name: 'mr-mime' }).abilities, ['soundproof', 'compoundeyes'])
assert.deepEqual(d.logMon(monLog, bulba).abilities, ['arenatrap', ''])
assert.deepEqual(d.gameStats({ hp: 45, bst: 318, legendary: false }, monLog, bulba), { hp: 88, attack: 11, defense: 39, 'special-attack': 78, 'special-defense': 42, speed: 61, bst: 319, legendary: false })
assert.deepEqual(d.gameStats({ hp: 45 }, { sets: [] }, bulba), { hp: 45 }) // log from before stats were read
assert.equal(d.logMon(monLog, undefined), null)
assert.deepEqual(d.parseLogMons('Pokemon base stats & type: unchanged'), {})
assert.ok(d.sameName('compound-eyes', 'compoundeyes'))
console.log('randomized stats checks passed')

// Evolution fixes in a log, and run settings.
const evoLog = `--Removing Impossible Evolutions--
Kadabra         -> Alakazam        at level 37
Slowpoke        -> Slowking        using a WATER STONE
--Random 2-Evolution Starters--
Set starter 1 to Machop`
assert.deepEqual(d.parseLogEvolutions(evoLog), [
  { from: 'kadabra', to: 'alakazam', how: 'Lv 37', level: 37 },
  { from: 'slowpoke', to: 'slowking', how: 'Water Stone', level: null },
])
assert.deepEqual(d.runSettings({ generation: 3, rules: null }), { monGen: 3, movesGen: 3, bosses: true })
assert.equal(d.nickname({ p1_nickname: 'Daniel', p2_nickname: 'CoolDaniel' }, 'p2'), 'CoolDaniel')
assert.equal(d.nickname({ p1_nickname: null, p2_nickname: 'Kirby' }, 'p1'), 'Kirby')
// A route is still to do while its living pair misses one of the two, not when it was failed or lost.
const { isOpen } = await import('../../../soullink/rules.js')
assert.deepEqual([['pending', 1, 2], ['team', null, 2], ['team', 1, 2], ['failed', null, 2], ['skipped', null, null]].map(([status, p1_pokemon_id, p2_pokemon_id]) => isOpen({ status, p1_pokemon_id, p2_pokemon_id })), [true, true, false, false, false])
console.log('log + settings checks passed')
