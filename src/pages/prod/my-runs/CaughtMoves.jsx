// The moves a Pokémon knew when it was caught, from its player's randomizer log, and the level that decides them.
import { useEffect, useState } from 'react'
import { getMovesInGeneration } from '../../../api/pokeapiGraphql.js'
import { moveIndex } from './data.js'

/** Every move by its log name, with the power and type of the run's move generation. Empty while loading. */
export function useRunMoves(movesGen) {
  const [moves, setMoves] = useState({})
  useEffect(() => {
    let live = true
    getMovesInGeneration(movesGen).then((list) => live && setMoves(moveIndex(list))).catch(() => { /* no moves shown */ })
    return () => { live = false }
  }, [movesGen])
  return moves
}

/** "Caught at Lv 3": the levels it can have on this route come first, any other gets a note. caught = see caughtAs. */
export function CatchLevel({ area, entry, caught, value, onPick }) {
  const { levels } = caught
  const sure = value ?? (levels.length === 1 ? levels[0] : '')
  return (
    <>
      <label className="catch-level">Caught {caught.entry !== entry && `as ${caught.entry.label} `}at <select value={sure} onChange={(e) => onPick(Number(e.target.value))}>
        {sure === '' && <option value="" disabled>which level?</option>}
        {levels.length > 0 && <optgroup label={`${area}, in the log`}>{levels.map((l) => <option key={l} value={l}>Lv {l}</option>)}</optgroup>}
        <optgroup label="Another level">
          {Array.from({ length: 100 }, (_, i) => i + 1).filter((l) => !levels.includes(l)).map((l) => <option key={l} value={l}>Lv {l}</option>)}
        </optgroup>
      </select></label>
      {value && levels.length > 0 && !levels.includes(value) && <span className="slot-warning">In the log it’s only at Lv {levels.join(', ')} here.</span>}
    </>
  )
}
