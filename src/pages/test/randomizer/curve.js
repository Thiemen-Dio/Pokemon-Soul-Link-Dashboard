// Reading a ROM export (soullink-randomizer's ExportData) for the Soul Link design rules:
// the boss level curve and when each evolution happens on it. See ~/.claude/pokemon-soullink-design.md.

/** Bosses in play order (Gen 4 HGSS tags from the randomizer). Rematches share a tag: the weakest team is the first fight. */
export const BOSS_ORDER = [
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => [`GYM${n}-LEADER`, `Gym ${n}`]),
  ['ELITE1', 'Elite Four 1'], ['ELITE2', 'Elite Four 2'], ['ELITE3', 'Elite Four 3'], ['ELITE4', 'Elite Four 4'], ['CHAMPION', 'Champion'],
  ...[9, 10, 11, 12, 13, 14, 15, 16].map((n) => [`GYM${n}-LEADER`, `Kanto gym ${n - 8}`]),
  ['UBER', 'Red'],
]

const ace = (t) => Math.max(...t.team.map((m) => m.level))

/** [{ tag, label, ace, team }] in play order, first fight of each boss. */
export function bossCurve(data) {
  return BOSS_ORDER.flatMap(([tag, label]) => {
    const fights = data.trainers.filter((t) => t.tag === tag && t.team.length)
    if (!fights.length) return []
    const first = fights.reduce((a, b) => (ace(b) < ace(a) ? b : a))
    return [{ tag, label, ace: ace(first), team: first.team }]
  })
}

// Methods whose value is a level (the rest carry an item, move or Pokémon id).
const LEVEL_METHODS = new Set(['LEVEL', 'LEVEL_ATTACK_HIGHER', 'LEVEL_DEFENSE_HIGHER', 'LEVEL_ATK_DEF_SAME', 'LEVEL_LOW_PV', 'LEVEL_HIGH_PV', 'LEVEL_CREATE_EXTRA', 'LEVEL_IS_EXTRA', 'LEVEL_FEMALE_ONLY', 'LEVEL_MALE_ONLY'])
export const methodGroup = (m) => (LEVEL_METHODS.has(m) ? 'level' : m.startsWith('TRADE') ? 'trade' : m.startsWith('STONE') || m.startsWith('LEVEL_ITEM') ? 'item' : m.startsWith('HAPPINESS') ? 'friendship' : 'other')

/**
 * Every evolution with where it lands on the curve. Level evolutions get `before`: the first boss whose ace
 * is at or above that level (null = only after the Champion: the design rule says those need fixing).
 */
export function evolutionCheck(data, curve = bossCurve(data)) {
  const champion = curve.find((b) => b.tag === 'CHAMPION')
  const main = curve.slice(0, curve.indexOf(champion) + 1)
  return data.pokemon.flatMap((p) => p.evolutions.map((e) => {
    const group = methodGroup(e.method)
    const level = group === 'level' ? e.value : null
    const before = level ? main.find((b) => b.ace >= level) ?? null : null
    return { from: p.id, to: e.to, method: e.method, group, level, before, late: level !== null && !before }
  }))
}
