// Release notes: what changed per release, newest first. Screenshots live in public/release-notes/.
import { Link } from 'react-router-dom'

const RELEASES = [
  {
    name: 'Prod patch 8',
    date: '17 December 2026',
    summary: 'Every catch knows its moves: read from your randomizer log, at the level you caught it.',
    compare: [
      ['Moves of a new catch', 'The normal game’s level 1 moves', 'The moves from your own log, at the level it was caught at'],
      ['The level it was caught at', 'Not kept', 'Filled in from the route. More than one level possible? Pick it from a list'],
      ['Evolved too soon, or by accident', 'No way back', '“Devolve into …” on its card, in the PC box and the team planner'],
      ['Playing now, on top of My runs', 'The oldest run in progress', 'The one you two changed last'],
      ['Menu in a narrow window', 'Words broke in two, the logo got squeezed', 'Whole words, a round logo, and a rounded rectangle around the open page'],
      ['A run you’re taking a break from', 'Stays “In progress”', 'Set it to “On pause” in the run log'],
      ['Release notes', 'Only text since the first one', 'A picture with every part'],
    ],
    sections: [
      {
        title: 'Do this once',
        image: ['upload-again.webp', 'In ⚙ Settings: the log is still there, but without the moves.', 776, 621],
        points: ['Both of you: open the run, ⚙ Settings, and upload your randomizer log again. The site never saved the moves before, so a log from before this patch doesn’t have them.', 'Pokémon you already caught in that run get their moves too.'],
      },
      {
        title: 'Devolve',
        image: ['devolve.webp', 'From Blastoise straight back to Squirtle.', 761, 466],
        points: ['For a Pokémon you evolved on the site too soon, or just to see what it becomes.', 'It keeps its nickname, moves and place in the run.', 'If the earlier stage shares a primary type with the team, the pair goes to the PC.'],
      },
      {
        title: 'Moves from the log',
        image: ['caught-moves.webp', 'Caught as a Zigzagoon at Lv 5, so it knows Slash, Fire Blast and Barrier.', 1523, 434], wide: true,
        points: ['The list at “+ Move” shows what your Pokémon learns in your game, and at which level.', 'A level the route doesn’t have gets a note, so a typo stands out.', 'Moves you picked yourself stay as they are.', 'The team planner’s attack range and Boss prep count with these moves.'],
      },
      {
        title: 'Playing now and On pause',
        image: ['on-pause.webp', 'JetBlack takes a break, Leaves from the vine is on top.', 1614, 589], wide: true,
        points: ['The run in progress you two changed last is always on top.', 'Put a run on pause with “Run” at the top of its run log. A paused run isn’t shown as “Playing now”.'],
      },
    ],
  },
  {
    name: 'Prod patch 7',
    date: '16 December 2026',
    summary: 'Filling in a catch together: nothing jumps away anymore, one shared nickname, and a score of who gets everyone killed.',
    compare: [
      ['When a pair is complete', 'The route closed right away and the page jumped', 'It stays open, in place, until you click “Next route”'],
      ['Nicknames', 'One per player, or one per pair for the whole run', 'One between the two Pokémon, with “+ Second nickname” for any pair'],
      ['Starters in a new version', 'No nickname yet', 'Keep the nickname they had last'],
      ['New pair, no shared types', 'Add it to the team planner yourself', 'Takes a free slot by itself'],
      ['Marking a pair as dead', 'Only in the run log', 'Also “💀 Died” on its card in the team planner and the PC box'],
      ['When a pair dies', 'Only how it happened', 'Also whose fault it was'],
    ],
    sections: [
      {
        title: 'Whose fault was it?',
        image: ['fault.webp', 'Marking a pair as dead now asks who to blame.', 864, 691],
        points: ['Pick it when you mark a pair as dead, or later in the graveyard.', 'The graveyard keeps the score over every version of the run. The Achievements page has it for all your runs.', 'Was your partner’s Pokémon clearly the better one? Then it counts as sabotage. Was it your own? Self-sabotage. Both have a title and achievements.'],
      },
      {
        title: 'Filling in together',
        image: ['shared-nickname.webp', 'One nickname between the two. The route stays open until you click “Next route”.', 1523, 337], wide: true,
        points: ['You see your partner’s catch and nickname come in while you type, without losing yours.', 'A pair that still misses one Pokémon stays the next route.', 'A new pair goes straight into a free slot of the team planner, if it shares no primary type with the plan.'],
      },
    ],
  },
  {
    name: 'Prod patch 6',
    date: '16 December 2026',
    summary: 'Failed a run? Start v2. And the run log follows the real route order.',
    compare: [
      ['After a failed try', 'Make a whole new run', '+ New version: same names, rules and partner, empty run log, new logs'],
      ['FireRed / LeafGreen routes', 'In the randomizer’s own order', 'In walkthrough order (Bulbapedia)'],
      ['Grass, surfing and fishing', 'Each its own encounter', 'One encounter per route, showing how you meet each Pokémon'],
      ['Possible catches', 'Always in view', 'Secret until you click a Pokémon field'],
    ],
    sections: [
      {
        title: 'Versions',
        image: ['new-version.webp', 'Starting the next version.', 864, 782],
        points: ['Every version keeps its own catches and randomizer logs. Switch between v1, v2… at the top of the run.', 'Starting a new version marks the old one as lost. Your invite and overlay links keep working.'],
      },
      {
        title: 'Run log',
        image: ['route-list.webp', 'One encounter per route, sorted by how you meet each Pokémon.', 1523, 1057], wide: true,
        points: ['Pick any route at “Encounter on”.', 'Filled in the wrong route? “Move this catch to…” puts it right.'],
      },
      {
        title: 'Randomized stats and abilities',
        image: ['log-stats.webp', 'This Blastoise has the stats of your own game, not the normal ones.', 761, 652],
        points: ['Pokémon cards show the base stats and abilities from your own randomizer log.', 'Logs uploaded before this patch don’t have them yet: upload them once more in ⚙ Settings.'],
      },
    ],
  },
  {
    name: 'Prod patch 5',
    date: '16 December 2026',
    summary: 'Change the player names of a run whenever you like.',
    compare: [
      ['Player names', 'Only when making the run', 'Any time, in the run’s ⚙ Settings'],
    ],
    sections: [
      {
        title: 'Player names',
        image: ['player-names.webp', 'Both names, in the run’s ⚙ Settings.', 776, 273],
        points: ['You and your partner can both change them. The new name shows everywhere in that run, also on the stream overlay.'],
      },
    ],
  },
  {
    name: 'Prod patch 4',
    date: '16 December 2026',
    summary: 'A button in the menu to switch between light and dark.',
    compare: [
      ['Light or dark', 'Always followed your device’s setting', 'Your own choice with the moon or sun button in the menu'],
    ],
    sections: [
      {
        title: 'Light and dark',
        image: ['dark-mode.webp', 'My runs in the dark.', 1650, 785], wide: true,
        points: ['Your choice is remembered on that device only. Until you pick one, the site still follows your device.'],
      },
    ],
  },
  {
    name: 'Prod patch 3',
    date: '16 December 2026',
    summary: 'The dashboard is online: open it on any device and log in.',
    compare: [
      ['Where it runs', 'Only on the PC it was made on', 'A website for everyone with an account'],
      ['Playing together', 'Your partner needed their own copy', 'Your partner joins with an invite link and logs in'],
    ],
    sections: [
      {
        title: 'Online site',
        image: ['login.webp', 'Log in from any device.', 600, 670],
        points: [
          'Your runs are the same everywhere: the website and the local version use the same database.',
          'Copy invite and overlay links from the website, so they work on other devices.',
        ],
      },
    ],
  },
  {
    name: 'Prod patch 2',
    date: '16 December 2026',
    summary: 'Everyone has their own runs: only you, your partner and admins can see and edit them.',
    compare: [
      ['Who sees a run', 'Everyone, even without logging in', 'You, your partner and admins'],
      ['Who edits a run', 'Every player on the list, in every run', 'You, your partner and admins'],
      ['Stream overlay', 'A link with the run’s name', 'A secret link per run (paste the new one into OBS once)'],
    ],
    sections: [
      {
        title: 'Runs',
        image: ['invite.webp', 'The invite link for your partner.', 776, 461],
        points: [
          'Invite your partner from the run’s ⚙ Settings: copy the link and send it. It works for one person.',
          'Admins can switch between My runs and All runs.',
          'Each run has its own link, so two runs can have the same name. Old links still work.',
        ],
      },
      {
        title: 'Achievements',
        image: ['career.webp', 'Your career: only the runs you play in.', 1278, 304],
        points: ['Your career counts only your own runs. Achievements inside a run are still shared with your partner.'],
      },
    ],
  },
  {
    name: 'Test to prod patch 1',
    date: '12 December 2026',
    summary: 'Two things now saved online: each player’s randomizer log, and every achievement you unlock.',
    compare: [
      ['Randomizer log', 'One log, kept only in the browser it was uploaded in', 'One log per player, saved online: your own game on any device'],
      ['Achievements', 'Worked out fresh each visit, so one could disappear again (a team member dies)', 'Saved online with their date: once unlocked, it stays unlocked'],
    ],
    sections: [
      {
        title: 'Randomizer logs',
        image: ['logs-per-player.webp', 'Your own log, and your partner’s below it.', 776, 524],
        points: [
          'In ⚙ Settings each player uploads their own log (pick who you are first). Your partner’s log shows there too.',
          'The run log lists, per player, only the Pokémon of their own game for the next area.',
          'A log uploaded before this update moves online by itself once you’ve picked who you are.',
        ],
      },
      {
        title: 'Achievements',
        image: ['unlock-dates.webp', 'Every unlock keeps its date.', 1208, 630],
        points: ['An unlock is stored with the date it first happened, for both of you. Changing run data later doesn’t take it away.'],
      },
    ],
  },
  {
    name: 'Prod patch 1',
    date: '12 December 2026',
    summary: 'A small fix to the run cards on My runs.',
    compare: [
      ['Run cards', 'A coloured dot per area (team, PC, dead, failed) that could spill into the next card', 'No dots: status, name, game, players and team'],
    ],
    sections: [
      {
        title: 'My runs',
        image: ['run-cards.webp', 'Run cards without the dots.', 1614, 296], wide: true,
        points: ['The area dots under each run card are gone. They overlapped the next card and added little; the run page still shows every area.'],
      },
    ],
  },
  {
    name: 'Test to prod 2',
    date: '29 November 2026',
    summary: 'Four Test projects are now the real site: the in-game style PC box, the new Pokédex, the new run page and achievements.',
    compare: [
      ['PC box', 'Every pair as linked sprites', 'Your own box like the in-game PC: boxes of 30, party, graveyard and a Run Pokédex'],
      ['Pokédex', 'One generation and one type at a time', 'Chip pickers with multi-pick and a “first type” double-tap; a bigger detail card'],
      ['Run page', 'Randomizer log as its own card', '⚙ Settings per run: who you are, generations, shared nicknames, the randomizer log'],
      ['Achievements', 'Medals at the bottom of a page', 'Their own page: trainer card, rivals, showcase and every unlock'],
    ],
    sections: [
      {
        title: 'PC box',
        image: ['pc-box-game.webp', 'Your own box, with the soul-linked partner on the left.', 1358, 1099],
        points: [
          'Your own Pokémon as box icons, 30 per box, on a random Gen 3-5 wallpaper. Switch to your partner’s box at the top.',
          'Point at a Pokémon to see it and its soul-linked partner on the left; click it for both full cards.',
          'Buttons for the PC boxes, the party and the graveyard, plus the Run Pokédex: everything caught, whole evolution lines count.',
        ],
      },
      {
        title: 'Pokédex',
        image: ['pokedex.webp', 'Generation and type as chips.', 1350, 1140],
        points: [
          'Generation and type chips are always open. Switch on multi-pick to choose several.',
          'Double-tap a type to make it the first type: only Pokémon with that type first are shown.',
          'Detail card with evolution methods, coloured stat bars, matchups and level-up moves per game. Opened from a run, it starts at that run’s generation.',
        ],
      },
      {
        title: 'Run page',
        image: ['settings.webp', '⚙ Settings of a run.', 864, 860],
        points: [
          '⚙ Settings on every run: who you are on this device, which generation the Pokémon and moves follow, shared nicknames, boss info and the randomizer log.',
          'Each player enters their own catches; a refresh button picks up your partner’s.',
          'A smaller timeline, a new share text and an evolution watch that reads the randomizer log.',
        ],
      },
      {
        title: 'Achievements',
        image: ['rivals.webp', 'Rivals: who holds each trainer class title.', 1278, 969],
        points: [
          'The 🏆 at the top of a run opens that run’s achievements. The big Achievements button under your runs and on the home page opens all time.',
          'Trainer card with score and rank, almost there / rarest / latest, Rivals (who holds each trainer class title), and the full list with filters.',
          'NEW marks what unlocked since your last visit. Hidden ones stay secret until unlocked.',
        ],
      },
    ],
  },
  {
    name: 'Test to prod 1',
    date: '23 November 2026',
    summary: 'What was built in the Test tab is now the real site. The old dashboard is replaced by My runs, and every run gets its own page built around the team.',
    compare: [
      ['Start page', 'The run log of one run', 'Home (news and stats of all runs) + My runs'],
      ['Choosing a run', 'Chips at the top of the page', 'Run cards with team, progress and status; “Playing now” on top'],
      ['The team', 'A list of the pairs on the team', 'Team planner: big sprites, suggestions, item and rule checks'],
      ['Run log', 'Every area open at once', 'Folded: only the next area is open, with what can appear there'],
      ['A Pokémon', 'Name, sprite and types', 'Card with nature, ability, stats, four moves, held item, evolving'],
      ['Shared primary types', 'A warning', 'Hard-locked: a clashing pair can’t be on the team'],
      ['Randomized runs', 'Type the Pokémon by hand', 'Search list, or upload the randomizer log to see every route'],
    ],
    sections: [
      {
        title: 'New structure',
        image: ['dashboard-home.png', 'My runs: the run you are playing, then every run with its team and a dot per area.', 1068, 457],
        points: [
          'Menu: Home, My runs, Pokédex, Release notes, Test. The Test tab stays as the playground for new ideas; what worked there is now the real site.',
          'My runs: the run you are playing, the New run button and cards for every run.',
          'Home (the real home page is still to be built): latest news from all runs, “In which runs did we use…?”, all runs side by side and the Hall of Fame.',
          'New run button with the run’s rules and randomizer settings.',
          'Every page needs a login; only the two players can change anything.',
        ],
      },
      {
        title: 'Team planner',
        image: ['team-planner.png', 'Both players’ six side by side, with the suggestions and checks on the right.', 1068, 1236],
        points: [
          'The main piece of a run: both sixes side by side, linked pairs, big sprites with BST, Speed and the held item’s icon.',
          'Pin pairs to keep them, Swap a pair, × takes one off and the rest move up.',
          'Best option: the best all-round team over every variable. Below it, best at one thing: balanced, fewest weaknesses, highest base stats, legendaries, attack coverage, defensive coverage, tanky, fast, hardest hitters.',
          'Flip through up to five options per choice. The same pairs always give the same suggestions.',
          'Held items are handed out where they help most (pinned items stay put), with a switch to work it out without items.',
          'Attack range (from damaging moves) and defence range (from typing), weak spots, and the rule checks.',
          'Clicking a Pokémon opens its card; clicking outside closes it.',
        ],
      },
      {
        title: 'Pokémon card',
        image: ['pokemon-card.png', 'A Pokémon as it is now in the run.', 729, 822],
        points: [
          'Animated sprite, nickname, species, types and a Pokédex button that opens the Pokédex on top of the run.',
          'Nature and ability side by side. The nature marks its stats: +Atk in red, −Def in blue.',
          'Stat bars coloured by how high they are (like PokémonDB), with nature and item included.',
          'Four move blocks coloured by type. New catches start with their level 1 moves.',
          'Held items and berries from the run’s generation, with pictures; pin an item or take it off with ×.',
          'What it is weak to and what it resists.',
          'Evolve from the card: it changes the Pokémon in the run, so types and stats stay right everywhere.',
          'Moves, item, nature and ability are saved in the database, so both players see them.',
        ],
      },
      {
        title: 'Run log',
        image: ['run-log-next-area.png', 'Only the next area is open, with everything that can appear there.', 1019, 419],
        points: [
          'Every area folded to one line; only the next area to catch is open. Click any line to open it.',
          'The open area shows what can appear there (levels, odds, dupe warnings). Tap a player’s name to fill in their catch.',
          'Randomized runs get a search list instead. “Not listed? Search all” works everywhere.',
          'Setting a pair to Dead asks what happened; the graveyard remembers it.',
        ],
      },
      {
        title: 'PC box',
        image: ['pc-box.png', 'Every caught pair; click one for both partners’ cards.', 1068, 1380],
        points: [
          'Every caught pair as linked sprites, coloured by status (team, PC, dead, failed), with filters.',
          'Click a Pokémon to see both partners’ cards side by side.',
        ],
      },
      {
        title: 'Rules',
        points: [
          'No shared primary types is hard-locked: a clashing pair can’t join the team, a new catch that would clash goes to the PC, and an evolution that causes a clash sends the pair to the PC. You get a message each time.',
          'Dupes clause checked over the whole run, by evolution line.',
        ],
      },
      {
        title: 'Getting ready and scouting',
        points: [
          'Next up: the next area, the next boss with its type and level cap, and how many of your team are weak to it.',
          'Level caps (mark bosses beaten), boss prep (super-effective moves learned before the cap), team weaknesses & coverage, evolution watch.',
          'Randomizer log: upload the Universal Pokémon Randomizer ZX log and every route shows its real Pokémon.',
          'Route finder with dupe chance, and an area planner that ranks areas by new evolution lines.',
        ],
      },
      {
        title: 'Story and sharing',
        points: [
          'Graveyard with favourites, run Pokédex, favourite types per player, achievements and a run timeline.',
          'Stream overlay for OBS and a share summary for Discord or chat.',
        ],
      },
    ],
  },
]

export default function ReleaseNotes() {
  return (
    <section className="release-notes">
      <h2>Release notes</h2>
      {RELEASES.map((r) => (
        <article key={r.name} className="release">
          <header className="release-head">
            <span className="release-tag">{r.name}</span>
            <span className="status small-print">{r.date}</span>
          </header>
          <p className="release-summary">{r.summary}</p>

          <div className="table-wrap">
            <table className="moves release-compare">
              <thead><tr><th /><th>Before</th><th>Now</th></tr></thead>
              <tbody>
                {r.compare.map(([what, before, now]) => (
                  <tr key={what}><th>{what}</th><td className="before">{before}</td><td className="now">{now}</td></tr>
                ))}
              </tbody>
            </table>
          </div>

          {r.sections.map((s) => (
            <section key={s.title} className={s.image && !s.wide ? 'release-section with-image' : 'release-section'}>
              <div>
                <h3>{s.title}</h3>
                <ul>{s.points.map((p) => <li key={p}>{p}</li>)}</ul>
              </div>
              {s.image && (
                <figure>
                  <img src={`/release-notes/${s.image[0]}`} alt={s.image[1]} width={s.image[2]} height={s.image[3]} loading="lazy" />
                  <figcaption className="status small-print">{s.image[1]}</figcaption>
                </figure>
              )}
            </section>
          ))}
          <p className="status small-print">Go to the <Link to="/my-runs">My runs</Link> to try it.</p>
        </article>
      ))}
    </section>
  )
}
