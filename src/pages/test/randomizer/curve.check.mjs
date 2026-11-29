// Self-check for the curve maths. Run: node src/pages/test/randomizer/curve.check.mjs
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { bossCurve, evolutionCheck } from './curve.js'

const data = JSON.parse(readFileSync(new URL('../../../../public/test/randomizer/heartgold.json', import.meta.url)))
const curve = bossCurve(data)
const at = (tag) => curve.find((b) => b.tag === tag)
assert.equal(at('GYM1-LEADER').ace, 13) // Falkner's Pidgeotto, not his rematch
assert.equal(at('GYM8-LEADER').ace, 41) // Clair's Kingdra
assert.equal(at('CHAMPION').ace, 50) // Lance, first fight
assert.equal(at('UBER').ace, 88) // Red
assert.equal(curve.length, 22)

const evos = evolutionCheck(data, curve)
const evo = (from, to) => evos.find((e) => e.from === from && e.to === to)
assert.equal(evo(147, 148).before.tag, 'GYM5-LEADER') // Dratini 30 → before Chuck (31)
assert.equal(evo(148, 149).late, true) // Dragonair 55 → only after Lance (50)
assert.equal(evo(64, 65).group, 'trade') // Kadabra → Alakazam
assert.equal(evo(133, 134).group, 'item') // Eevee + Water Stone
console.log('curve checks passed')
