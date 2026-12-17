// Dashboard helpers: PokeAPI lookups and run maths. Nothing here writes to the run database.
import { PLAYERS, primaryType } from '../../../soullink/rules.js'

const GRAPHQL = 'https://graphql.pokeapi.co/v1beta2'
const REGION_BY_GEN = { 1: 'kanto', 2: 'johto', 3: 'hoenn', 4: 'sinnoh', 5: 'unova', 6: 'kalos', 7: 'alola', 8: 'galar', 9: 'paldea' }

// shortcut: takes the first game of a version group ('black-white' → 'black'), upgrade when runs store their exact version.
export const versionOf = (baseGame) => baseGame.split('-')[0]

/** "Route 1" in Gen 5 → "unova-route-1"; "Pinwheel Forest" → "pinwheel-forest" (PokeAPI location names). */
export function locationSlug(area, gen) {
  const slug = area.toLowerCase().replace(/['’.]/g, '').replace(/\s+/g, '-')
  // Names every region has (routes, Victory Road, Safari Zone) carry the region in PokeAPI.
  return /^(route-\d+|victory-road|safari-zone)$/.test(slug) ? `${REGION_BY_GEN[gen]}-${slug}` : slug
}

// Gift areas PokeAPI has no wild data for: { area: [pokemonId, level] }.
export const GIFTS = {
  'Lavaridge Town (egg)': [360, 5], // Wynaut egg
  'Fortree City (Castform)': [351, 25],
  'Mossdeep City (Beldum)': [374, 5],
}

const cache = new Map()

/** Wild encounters on one location in one game, grouped per Pokémon: levels, methods, total chance. */
export function getAreaEncounters(location, version) {
  const key = `${location}|${version}`
  if (!cache.has(key)) {
    // Area names can be typed by players (custom areas), so they go in as variables, never into the query text.
    const query = `query ($ver: String!, $loc: String!) { encounter(where: {version: {name: {_eq: $ver}}, locationarea: {location: {name: {_eq: $loc}}}}) {
      min_level max_level pokemon { id name pokemon_species_id } encounterslot { rarity encountermethod { name } } } }`
    const body = JSON.stringify({ query, variables: { ver: version, loc: location } })
    const p = fetch(GRAPHQL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`PokeAPI returned ${r.status}`))))
      .then(({ data, errors }) => {
        if (errors) throw new Error(errors[0].message)
        const byMon = {}
        for (const e of data.encounter) {
          const m = (byMon[e.pokemon.id] ??= { id: e.pokemon.id, name: e.pokemon.name, dex: e.pokemon.pokemon_species_id, min: 99, max: 0, methods: {} })
          m.min = Math.min(m.min, e.min_level)
          m.max = Math.max(m.max, e.max_level)
          const method = e.encounterslot?.encountermethod?.name ?? 'other'
          m.methods[method] = (m.methods[method] ?? 0) + (e.encounterslot?.rarity ?? 0)
        }
        return Object.values(byMon).sort((a, b) => sum(b.methods) - sum(a.methods))
      })
    cache.set(key, p)
    p.catch(() => cache.delete(key))
  }
  return cache.get(key)
}
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0)

/** Every Pokémon either player caught in this run: [{ id, player, area, status }]. */
export function catches(encounters) {
  return encounters.flatMap((e) =>
    PLAYERS.filter((p) => e[`${p}_pokemon_id`]).map((p) => ({ id: e[`${p}_pokemon_id`], player: p, area: e.area, status: e.status, nickname: e[`${p}_nickname`] })),
  )
}

/** Primary types already used by team pairs. */
export function teamPrimaryTypes(encounters, rosterById, gen) {
  return new Set(
    encounters.filter((e) => e.status === 'team').flatMap((e) => PLAYERS.map((p) => primaryType(rosterById[e[`${p}_pokemon_id`]], gen))).filter(Boolean),
  )
}

// Vanilla boss aces (highest level on the boss's team). Hacks like JetBlack will differ.
export const LEVEL_CAPS = {
  emerald: [
    ['Roxanne', 'rock', 15], ['Brawly', 'fighting', 19], ['Wattson', 'electric', 24], ['Flannery', 'fire', 29],
    ['Norman', 'normal', 31], ['Winona', 'flying', 33], ['Tate & Liza', 'psychic', 42], ['Juan', 'water', 46],
    ['Sidney', 'dark', 49], ['Phoebe', 'ghost', 51], ['Glacia', 'ice', 53], ['Drake', 'dragon', 55], ['Wallace', 'water', 58],
  ],
  'black-white': [
    ['Cilan / Chili / Cress', 'grass', 14], ['Lenora', 'normal', 20], ['Burgh', 'bug', 23], ['Elesa', 'electric', 27],
    ['Clay', 'ground', 31], ['Skyla', 'flying', 35], ['Brycen', 'ice', 39], ['Drayden / Iris', 'dragon', 43],
    ['Elite Four', 'psychic', 50], ['N', 'dragon', 52], ['Ghetsis', 'dark', 54],
  ],
}

/** "3 min ago" style text. */
export function timeAgo(iso) {
  const s = (Date.now() - new Date(iso)) / 1000
  if (s < 60) return 'just now'
  for (const [unit, size] of [['day', 86400], ['hour', 3600], ['min', 60]]) {
    if (s >= size) {
      const n = Math.floor(s / size)
      return `${n} ${unit}${n > 1 && unit !== 'min' ? 's' : ''} ago`
    }
  }
}

/** Next evolutions of these species: { [fromSpeciesId]: [{ id, name, generation, how }] }. */
export async function getNextEvolutions(speciesIds) {
  if (speciesIds.length === 0) return {}
  const query = `query ($ids: [Int!]) { pokemonspecies(where: {evolves_from_species_id: {_in: $ids}}) {
    id name generation_id evolves_from_species_id
    pokemonevolutions { min_level min_happiness time_of_day evolutiontrigger { name } item { name } } } }`
  const res = await fetch(GRAPHQL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables: { ids: speciesIds } }) })
  if (!res.ok) throw new Error(`PokeAPI returned ${res.status}`)
  const { data, errors } = await res.json()
  if (errors) throw new Error(errors[0].message)
  const out = {}
  for (const s of data.pokemonspecies) {
    (out[s.evolves_from_species_id] ??= []).push({ id: s.id, name: s.name, generation: s.generation_id, how: evolutionHow(s.pokemonevolutions[0]), level: s.pokemonevolutions[0]?.min_level ?? null, trade: s.pokemonevolutions[0]?.evolutiontrigger?.name === 'trade', item: s.pokemonevolutions[0]?.item?.name ?? null })
  }
  return out
}

function evolutionHow(e) {
  if (!e) return 'special'
  const bits = []
  if (e.min_level) bits.push(`Lv ${e.min_level}`)
  if (e.item) bits.push(e.item.name.replace(/-/g, ' '))
  if (e.min_happiness) bits.push('friendship')
  if (e.time_of_day) bits.push(e.time_of_day)
  if (e.evolutiontrigger?.name === 'trade') bits.push('trade')
  return bits.join(', ') || e.evolutiontrigger?.name?.replace(/-/g, ' ') || 'special'
}

/**
 * Base stats and legendary flag per PokeAPI pokemon id:
 * { [id]: { hp, attack, defense, 'special-attack', 'special-defense', speed, bst, legendary } }.
 * shortcut: today's stats (Gen 6+ buffs included), upgrade if older-gen totals matter.
 */
export async function getMonStats(ids) {
  if (ids.length === 0) return {}
  const query = `query ($ids: [Int!]) { pokemon(where: {id: {_in: $ids}}) {
    id pokemonspecy { is_legendary is_mythical } pokemonstats { base_stat stat { name } } } }`
  const r = await fetch(GRAPHQL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query, variables: { ids } }) })
  if (!r.ok) throw new Error(`PokeAPI returned ${r.status}`)
  const { data, errors } = await r.json()
  if (errors) throw new Error(errors[0].message)
  return Object.fromEntries(data.pokemon.map((p) => {
    const stats = Object.fromEntries(p.pokemonstats.map((s) => [s.stat.name, s.base_stat]))
    stats.bst = p.pokemonstats.reduce((t, s) => t + s.base_stat, 0)
    stats.legendary = !!(p.pokemonspecy?.is_legendary || p.pokemonspecy?.is_mythical)
    return [p.id, stats]
  }))
}

// ---- Universal Pokémon Randomizer ZX log ----

const words = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const squash = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/♀/g, 'f').replace(/♂/g, 'm').replace(/[^a-z0-9]/g, '')

/**
 * The "--Wild Pokemon--" section of a randomizer log: [{ name: 'Route 1 Grass/Cave', mons: [{ name, min, max }] }].
 * Format (ZX Randomizer.java logWildPokemonChanges): "Set #1 - Route 1 Grass/Cave (rate=20)",
 * then one line per Pokémon: "Lillipup Lv4   HP 45 …" or "Patrat Lvs 2-4   HP …".
 */
export function parseRandomizerLog(text) {
  const lines = text.split(/\r?\n/)
  // "--Random Starters--": "Set starter 1 to Noctowl" → a "Starter" set (level 5).
  const starters = lines.map((l) => l.match(/^Set starter \d+ to (.+?)\s*$/)?.[1]).filter(Boolean)
  const starterSet = starters.length ? [{ name: 'Starter', mons: starters.map((name) => ({ name, min: 5, max: 5 })) }] : []
  const at = lines.findIndex((l) => l.trim() === '--Wild Pokemon--')
  if (at < 0) return []
  const sets = []
  for (const line of lines.slice(at + 1)) {
    if (/^--.*--$/.test(line.trim())) break
    const head = line.match(/^Set #\d+(?: - (.*?))? \(rate=\d+\)/)
    if (head) { sets.push({ name: head[1] ?? `Set ${sets.length + 1}`, mons: [] }); continue }
    if (/^\s*(?:\w+ )?SOS: /.test(line)) continue // Gen 7 SOS allies ("SOS:", "Rain SOS:"): not a first encounter
    const mon = line.match(/^\s*(.+?) Lvs? ?(\d+)(?:-(\d+))?/)
    if (mon && sets.length) sets.at(-1).mons.push({ name: mon[1].trim(), min: Number(mon[2]), max: Number(mon[3] ?? mon[2]) })
  }
  return [...starterSet, ...sets]
}

// How a set's Pokémon are met, as the randomizer writes it after the area name ("Route 1 Surfing"), per game generation.
const HOW_MET = new RegExp(`(?:, Table \\d+.*| (?:(?:Morning|Day|Night) )?(?:${[
  'Grass/Cave(?: \\(.*\\))?', 'Surf(?:ing)?(?: Spots)?', '(?:Night )?Fishing(?: Spots| Swarm| Replacement)?', '(?:Old|Good|Super) Rod', 'Rock Smash', 'Headbutt',
  'Doubles Grass', 'Shaking Spots', 'Long Grass', 'Rough Terrain/Tall Grass', '(?:Yellow|Red|Purple) Flowers', '(?:Common|Uncommon|Rare) Horde', 'Swarms?(?:/Radar/GBA)?', '\\S+ Radio',
].join('|')}))$`)

/** The areas in a log, in log order. One area = one encounter: "ROUTE 1 Grass/Cave" and "ROUTE 1 Surfing" are both "ROUTE 1". */
export function logAreas(sets) {
  return [...new Set(sets.map((s) => s.name.replace(HOW_MET, '')))].filter((a) => a !== 'Starter')
}

// The randomizer shortens forms: "Vulpix-A" = Alolan Vulpix, "Rotom-W" = Wash Rotom (counted as Rotom).
const logSlugs = (name) => {
  const base = name.replace(/-[A-Za-z0-9]+$/, '')
  return [squash(name), /-A$/.test(name) && squash(`${base}alola`), squash(base)]
}

/** Sets in the log that belong to an area: "Route 1 Grass/Cave" belongs to "Route 1", not to "Route 10". */
export function logSetsFor(area, sets) {
  const a = words(area)
  return sets.filter((s) => { const n = words(s.name); return n === a || n.startsWith(`${a} `) })
}

/**
 * An area's Pokémon from the log, shaped like getAreaEncounters. where = every way to meet it ("Grass/Cave, Surfing"),
 * spots = its levels per way: { 'Grass/Cave': { min, max } } (Gen 7's numbered tables count as one).
 */
export function logEncounters(area, sets, roster) {
  const bySlug = {}
  for (const e of roster) bySlug[squash(e.name)] ??= e // species come before forms, so they win
  const byMon = {}
  for (const s of logSetsFor(area, sets)) {
    const where = s.name.slice(area.length).replace(/^[\s,]+/, '') || 'wild'
    for (const m of s.mons) {
      const e = logSlugs(m.name).map((k) => k && bySlug[k]).find(Boolean)
      if (!e) continue
      const x = (byMon[e.id] ??= { id: e.id, name: e.name, dex: e.dex, min: 99, max: 0, methods: {}, where: new Set(), spots: {} })
      for (const range of [x, (x.spots[/^Table /.test(where) ? '' : where] ??= { min: 99, max: 0 })]) {
        range.min = Math.min(range.min, m.min)
        range.max = Math.max(range.max, m.max)
      }
      x.where.add(where)
    }
  }
  return Object.values(byMon).map((m) => ({ ...m, where: [...m.where].join(', ') }))
}

const LOG_STATS = { hp: ['HP'], attack: ['ATK'], defense: ['DEF'], 'special-attack': ['SATK', 'SPEC'], 'special-defense': ['SDEF', 'SPEC'], speed: ['SPD', 'SPE'] }

/**
 * The "--Pokemon Base Stats & Types--" table of a log: { bulbasaur: { stats: { hp, …, bst }, abilities: ['arenatrap', 'suctioncups'] } }.
 * Abilities keep their slot: the third one is the hidden ability, '' = none.
 */
export function parseLogMons(text) {
  const lines = text.split(/\r?\n/)
  const at = lines.findIndex((l) => l.startsWith('NUM|NAME') && /\|\s*HP\|/.test(l))
  if (at < 0) return {}
  const cells = (line) => line.split('|').map((c) => c.trim())
  const head = cells(lines[at])
  const statAt = Object.entries(LOG_STATS).map(([stat, names]) => [stat, head.findIndex((h) => names.includes(h))])
  const out = {}
  for (const line of lines.slice(at + 1)) {
    const row = cells(line)
    if (!/^\d+$/.test(row[0])) break
    const stats = Object.fromEntries(statAt.map(([stat, i]) => [stat, Number(row[i])]))
    if (Object.values(stats).some(Number.isNaN)) continue
    stats.bst = Object.values(stats).reduce((a, b) => a + b, 0)
    out[squash(row[1])] = { stats, abilities: head.flatMap((h, i) => (h.startsWith('ABILITY') ? [squash(row[i] ?? '')] : [])) }
  }
  return out
}

const logKey = (entry) => squash(entry.name.replace(/-alola$/, '-a'))

/** How one Pokémon is in a player's own game: { stats, abilities } from their log, or null when it isn't in there. */
export function logMon(log, entry) {
  return (entry && log?.mons?.[logKey(entry)]) || null
}

// Moves that were renamed after Gen 5: the log has the old name.
const RENAMED_MOVES = { hijumpkick: 'highjumpkick', faintattack: 'feintattack', smellingsalt: 'smellingsalts' }

/**
 * The "--Pokemon Movesets--" section of a log: { bulbasaur: [[1, 'megakick'], [4, 'extremespeed']] }, in the game's own order.
 * Level 0 = learned on evolving. Egg moves aren't read.
 */
export function parseLogMoves(text) {
  const lines = text.split(/\r?\n/)
  const at = lines.findIndex((l) => l.trim() === '--Pokemon Movesets--')
  const out = {}
  let learns = null
  for (const line of at < 0 ? [] : lines.slice(at + 1)) {
    if (/^--.*--$/.test(line.trim())) break
    const mon = line.match(/^\d+ (.+?)\s+->/)
    const move = line.match(/^(?:Level (\d+)\s*|Learned upon evolution): (.+)/)
    if (mon) learns = out[squash(mon[1])] = []
    else if (move && learns) learns.push([Number(move[1] ?? 0), RENAMED_MOVES[squash(move[2])] ?? squash(move[2])])
  }
  return out
}

/** What one Pokémon learns by level in a player's own game: [[level, move]], or null when their log doesn't say. */
export const logLearnset = (log, entry) => (entry && log?.moves?.[logKey(entry)]) || null

/** Moves by the name a log uses ("megakick"). */
export const moveIndex = (moves) => Object.fromEntries(moves.map((m) => [squash(m.name), m]))

/** The moves a wild Pokémon of this level knows, like the games do it: it learns everything up to its level and keeps the last four. */
export function movesAtLevel(learnset, level) {
  const known = []
  for (const [at, move] of learnset) if (at > 0 && at <= level && !known.includes(move)) known.push(move)
  return known.slice(-4)
}

/**
 * What a Pokémon was when it was caught, and the levels it can have there in this player's log: { entry, levels: [2, 3, 5] }.
 * Evolved since: the stage of its family that the area does have. No levels = the log doesn't have it there (a gift, a trade).
 */
export function caughtAs(area, entry, log, rosterById, families) {
  const sets = entry && log ? logSetsFor(area, log.sets) : []
  const family = families[entry?.dex]
  for (const e of sets.length ? [entry, ...Object.values(rosterById).filter((x) => family && families[x.dex] === family)] : []) {
    const levels = new Set()
    for (const m of sets.flatMap((s) => s.mons)) if (logSlugs(m.name).includes(logKey(e))) for (let l = m.min; l <= m.max; l++) levels.add(l)
    if (levels.size) return { entry: e, levels: [...levels].sort((a, b) => a - b) }
  }
  return { entry, levels: [] }
}

/**
 * A caught Pokémon's moves: the saved ones, else what it knew when it was caught (caught = see caughtAs, index = see moveIndex).
 * Until its level is picked it counts as the lowest level the area has it at.
 */
export function caughtMoves(build, caught, log, index) {
  if (build?.moves) return build.moves
  return movesAtLevel(logLearnset(log, caught.entry) ?? [], build?.level ?? caught.levels[0] ?? 0).map((m) => index[m]).filter(Boolean)
}

/** Base stats in this player's game: the log's if it has them, else the normal game's. */
export function gameStats(normal, log, entry) {
  const own = logMon(log, entry)
  return own ? { ...normal, ...own.stats } : normal
}

/** A name from the log ("suctioncups") and one from PokeAPI ("suction-cups") are the same. */
export const sameName = (a, b) => squash(a) === squash(b)

const HELD_CATEGORIES = ['held-items', 'choice', 'bad-held-items', 'plates', 'species-specific', 'type-enhancement', 'scarves', 'jewels', 'mega-stones', 'effort-training', 'training']
let holdItems = null
/** Every item a Pokémon can hold, with the generation it first appears in: [{ name, berry, gen }]. Cached. */
export function getHoldItems() {
  holdItems ??= fetch(GRAPHQL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: `query ($cats: [String!]) { item(where: {_or: [{itemcategory: {name: {_in: $cats}}}, {itemcategory: {itempocket: {name: {_eq: "berries"}}}}]}, order_by: {name: asc}) {
        name itemcategory { itempocket { name } } itemgameindices(order_by: {generation_id: asc}, limit: 1) { generation_id } } }`,
      variables: { cats: HELD_CATEGORIES },
    }),
  })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`PokeAPI returned ${r.status}`))))
    .then(({ data, errors }) => {
      if (errors) throw new Error(errors[0].message)
      // Items with no game data yet (newest games only) are left out.
      return data.item.filter((i) => i.itemgameindices[0]).map((i) => ({ name: i.name, berry: i.itemcategory.itempocket.name === 'berries', gen: i.itemgameindices[0].generation_id }))
    })
  holdItems.catch(() => { holdItems = null })
  return holdItems
}

/**
 * "--Removing Impossible Evolutions--" (and "--Randomized Evolutions--") lines of a randomizer log:
 * "Kadabra         -> Alakazam        at level 37" → [{ from: 'kadabra', to: 'alakazam', how: 'Lv 37' }].
 */
export function parseLogEvolutions(text) {
  const out = []
  let inside = false
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim()
    if (/^--.*--$/.test(t)) { inside = /evolution/i.test(t); continue }
    const m = inside && t.match(/^(.+?)\s+->\s+(.+?)\s+(at level (\d+)|using an? (.+)|.+)$/)
    if (!m) continue
    const how = m[4] ? `Lv ${m[4]}` : m[5] ? m[5].toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : m[3]
    out.push({ from: squash(m[1]), to: squash(m[2]), how, level: m[4] ? Number(m[4]) : null })
  }
  return out
}

/**
 * A run's settings (saved in runs.rules), with defaults for older runs:
 * monGen = generation for Pokémon typing, learnsets and abilities; movesGen = generation for move power/type;
 * bosses = show boss names and Boss prep.
 */
export function runSettings(run) {
  const r = run.rules ?? {}
  return {
    monGen: r.pokemon_gen ?? run.generation,
    movesGen: r.moves_gen ?? run.generation,
    bosses: r.hide_bosses !== true,
  }
}

/** The name shown for a player's Pokémon: the pair's shared nickname, or this player's own. */
export const nickname = (row, player) => row[`${player}_nickname`] || row.p1_nickname || row.p2_nickname || ''

// Which player this browser belongs to, per run ('p1' | 'p2' | null). shortcut: per browser, move to logins when both play online.
export const readMe = (runId) => { try { return localStorage.getItem(`dash-me-${runId}`) } catch { return null } }
export const writeMe = (runId, p) => { try { if (p) localStorage.setItem(`dash-me-${runId}`, p); else localStorage.removeItem(`dash-me-${runId}`) } catch { /* not remembered */ } }

/** The randomizer log's version of an evolution (e.g. a trade made Lv 37), or null. */
export function logEvolution(log, fromName, toName) {
  return log?.evos?.find((e) => e.from === squash(fromName) && e.to === squash(toName)) ?? null
}
