# Beta 1 Design — 8-Planet Arena + Solar Conquest

**Status:** preparation/design, approved direction 2026-12-26. Not implemented.
Proto8 finishes first. Beta 1 ships as protocol 9 (`proto9`, `minProto 9`)
because world layout, discovery state and team/capture state change the wire
format.

Two deliverables, one shared foundation. **Both modes exist in all three
play types** (owner direction 2026-12-26):

|  | Singleplayer | Multiplayer (public) | Room code (private) |
|---|---|---|---|
| **Arena** | Solo 3-team with bots, 8-planet system | Public Arena, 3 teams, server bots fill 3v3v3 default, no player limit | **Room Arena is FFA only** (owner direction 2026-12-26) |
| **Solar Conquest** | Solo + team bots both sides, 8-planet systems | Public Conquest queue/room, bots fill teams | Private Conquest room by code, teams by join order/host |

Mode (Arena/Conquest) and play type (single/multi/room) are menu choices,
with one exception: **room-code Arena can only be FFA** — private Arena
rooms are free-for-all, no teams. Public Arena is 3 teams; singleplayer
Arena is 3 teams with bots. Conquest rooms are team conquest as normal.
Room codes carry the mode; joining a code joins that mode. Singleplayer
Conquest must be fully playable with bots on both teams.

1. **Arena (default mode, 3 teams, no time limit):** full 8-planet solar
   system, three teams in one system, endless score/discovery/expedition
   play with no end goal. Mercury → Neptune
   orbit the star. Earth orbit is reserved for player/bot spawns (no NPC
   Earth). Uranus and Neptune are genuinely far: reaching them is a fuel
   navigation expedition, and finding them needs satellites/observatory.
2. **Solar Conquest (new mode, 2 teams, end goal):** two solar systems, two
   teams, match ends by star capture (score fallback at time limit). Conquer the
   opponent team's solar system planet by planet, then their star. Defenders
   fight by forcing attackers into their own star while the attackers try to
   capture it.

---

## 1. Design pillars

1. **Distance is gameplay.** The outer system is not decoration. Fuel
   capacity (30→60 min by slots), Collector refuelling near a star, gas for
   thrust and weapons, and gravity assists decide who can reach Neptune and
   who gets home.
2. **Finding is gameplay.** Far planets are not marked for free. Satellites
   and Observatory discover planets; discovery is information you earn,
   share with your team, and can lose the race for.
3. **Gravity is a weapon.** Especially in Solar Conquest: the defending star
   is the strongest defender. Recoil, rocket knockback, collision shoves and
   thruster-gas denial push attackers sunward; attackers must capture from
   dangerous inner orbits.
4. **Same rules for everyone.** Player = bot numbers, team = team numbers.
   No hidden stat advantages. Bots fill empty team slots.
5. **One codebase, deterministic worlds.** Planet positions are a pure
   function of server time and world seed, identical on client and Worker.
   No per-frame planet position sync.

## 2. Shared foundation: solar-system world model

### 2.1 Bodies

Every solar-system body has: name, orbit radius, orbital period/phase,
body radius, density, entity mass (`radius²/100 × density`, proto8 model),
colour/art, capture state (Conquest), discovery state (per player/team),
resource profile (refuel/mineral/gas value), gravity strength.

Proposed Arena layout (tune in playtest; distances are the point):

| Body | Orbit radius | Body radius | Density | Mass | Role |
|---|---:|---:|---:|---:|---|
| Sun | 0 | 525 | — | — | Fuel source, death surface, gravity centre |
| Mercury | 850 | 55 | 1.4 | 42 | Inner danger zone, rich, Collector-adjacent |
| Venus | 1050 | 85 | 1.1 | 79 | Inner system, gas-rich |
| Earth orbit | 1400–2200 band | — | — | — | **Reserved: player/bot spawns. No NPC Earth body: the players ARE the Earth-like planets, so there is no extra computer-controlled planet named Earth orbiting there** |
| Mars | 2800 | 70 | 0.9 | 44 | Mid system, mineral-rich |
| Asteroid belt | 3350 | — | — | — | Existing belt gameplay moves here |
| Jupiter | 4200 | 280 | 0.35 | 274 | Gas giant, local gravity well, slingshot |
| Saturn | 5800 | 240 + rings | 0.3 | 173 | Rings, gas, gravity well |
| Uranus | 7600 | 170 | 0.45 | 130 | Far expedition, discovery required |
| Neptune | 9500 | 165 | 0.5 | 136 | Farthest expedition, best rewards |
| Far boundary | 11500 | — | — | — | Far damage ramp beyond Neptune |

Notes:

- Current far boundary (6000–7500) and belt (2600) move outward. Spawn band,
  Collector zone and inner combat stay familiar; the new game is outward.
- Gas giants are low density, large radius: big gravity/collision presence
  without absurd mass. Rocky planets are denser and smaller. This is why the
  proto8 density model exists.
- Jupiter/Saturn get local gravity (first version: only gas giants, capped
  influence radius). Rocky planets are solid collision bodies first; local
  gravity for all planets is a later tuning step if performance allows.
- **Planets are not killable in Beta 1.** They are indestructible bodies:
  you collide, orbit, capture and harvest them, you cannot destroy them.
  Killable planets would break discovery, capture, special resources and
  expedition planning, and invite griefing the map itself. If destruction
  is ever added, it needs a long respawn and is a later decision.
- **Planet gravity:** every solar planet pulls you. Surface gravity scales
  with density, influence radius is 7x body radius, force falls with
  distance squared and tapers to zero at the edge. Rocky planets pull
  hard for their size, gas giants pull over a huge area. Use it for
  slingshots, orbit capture and refuel orbits; fear it when a defender
  shoves you toward a planet or star.
- No colonisation in Arena v1.
  Capturing is a Conquest mechanic; Arena planets give refuel/resource/
  discovery rewards for reaching and orbiting them.

### 2.2 Deterministic ephemeris

```text
angle(body, t) = phase + 2π × (t / period)
pos(body, t)   = centre + orbitRadius × (cos angle, sin angle)
period         ∝ orbitRadius^1.5   (Kepler-shaped, tuned for game pace)
```

- Server time is the only clock. Client and Worker compute identical
  positions; snapshots carry `serverTime` and `worldSeed`, not planet coords.
- Orbital periods must be slow enough to plan an expedition and fast enough
  that Neptune is not always on the far side. Tune: Mercury minutes,
  Neptune tens of minutes. Exact periods are playtest numbers, recorded in
  the world definition table in both client and Worker from one source list.
- Collision/projectile checks use body position at the simulation step.
  Laser blocking uses entity mass: every solar planet blocks (mass > 25).

### 2.3 Fuel navigation

- Fuel capacity already scales 30 min (5 slots) → 60 min (15 slots).
  A Neptune round trip must be impossible on a fresh 5-slot planet without
  refuelling, and possible for a grown planet with planning.
- Refuel sources, in order of risk: Collector near your star (dangerous,
  free), orbiting a discovered planet (slow refuel while in its orbit ring,
  exposed), gas condensers (gas is thrust/weapon fuel, not life fuel —
  keep the two resources distinct in UI copy).
- Trajectory preview must show predicted path long enough to plan transfers,
  with planet positions at arrival time, not current positions. This is the
  main new client computation; cache and step it like the current trajectory.
- UI: expedition readout when targeting a discovered planet — distance,
  estimated fuel to reach, fuel to return to nearest refuel, warning if the
  return leg does not close. No autopilot in Beta 1; navigation is skill.

### 2.4 Discovery: satellites find planets

Problem: fog/vision is local. Neptune at 9500 cannot be seen from Earth
orbit, and a marker for free would delete the expedition.

Mechanic:

- **All planets start unknown.** Mercury, Venus, Mars, Jupiter, Saturn,
  Uranus and Neptune are all undiscovered at spawn (owner direction
  2026-12-26). No planet marker, name or orbit ring is given for free.
  The only known geography is your own star and your Earth-orbit spawn band.
- **Undiscovered:** planet exists physically (collision/gravity) but has no
  marker, name or orbit ring on your map until discovered.
- **Observatory:** while built, slowly scans: reveals bearing (direction
  wedge) to the nearest undiscovered planet, then exact orbit ring after
  sustained scan. Observatory finally gets a real job.
- **Satellite = exploration first, battle second.** Satellite battle damage
  (6 / 0.8s = 7.5 DPS) is deliberately weaker than Fighter Drone
  (12 / 0.8s = 15 DPS). You build satellites to find planets and watch space;
  you build fighter drones to fight. Beta 1 exploration value must stay
  ahead of satellite battle value in every balance pass.
- **Satellite probe:** a satellite can be sent on a discovery burn: it leaves
  orbit toward a chosen bearing, travels, and pings back anything within its
  sensor radius — exact position, name, orbit. Probe is consumed. This is
  the active, skill-based finder and the reason to build satellites before
  an expedition.
- **Discovery is shared with your team** in both Arena (3 teams) and Conquest.
  First discovery of Uranus/Neptune in Arena announces to the room and pays
  a mineral/gas bounty; in Conquest it is team intelligence.
- **In-game chat (arras.io style):** Enter opens chat, Tab switches
  team/all, messages show as overhead bubbles above your planet plus a
  small fading log, name in team colour, rate-limited and length-capped.
  Team chat is for capture calls: "push star", "Neptune found", "help ring".
- Minimap/system map: discovered planets, orbit rings, stars, teammates
  (Conquest), bearing wedges for partially scanned planets. Undiscovered
  space stays blank. The map is a toggle, not a permanent HUD tax.

Open tuning: scan times, probe speed/range/cost (proposal: probe = one
satellite + 25 gas burn), bounty sizes. Scan/probe difficulty scales with
distance: Mercury/Venus are found quickly, Uranus/Neptune are long projects.
No planet starts discovered.

### 2.5 Special planet resources (separate system)

Owner vision 2026-12-26: each planet may have a **special resource**, kept
as a **separate system from normal resources** (minerals / gas / energy /
fuel) so players do not get confused and the economy does not become
overcomplicated.

Rules for the design:

- Normal economy is unchanged. Special resources never replace minerals,
  gas, energy or fuel, and normal buildings never cost special resources.
- One special resource per planet, one icon, one simple use. If a player
  needs a wiki to understand it, it is too complicated.
- Collected by orbiting/holding that planet; shown as a small separate
  stockpile, not mixed into the mineral/gas HUD numbers.
- Spent only on special things: expedition/conquest advantages, team
  bonuses, or score. Never on basic survival.
- Examples only, to be chosen in playtest: Mercury = heat-proof alloy
  (shield/Collector bonus), Venus = acid gas (laser/rocket bonus),
  Mars = iron (turret/drone bonus), Jupiter = helium-3 (fuel/thruster
  bonus), Saturn = ring ice (heal/shield bonus), Uranus = exotic ice,
  Neptune = deep exotic (best score/expedition bonus).
- In Conquest, special resources are why outer planets matter before the
  star assault; in Arena they are the long-term collection goal.

## 3. Arena Beta 1 rules — 3 teams, no time limit

Owner direction 2026-12-26: Arena default is a **3-team game mode with no
time limit**; Conquest is the 2-team mode with an end goal. Arena is the
endless living system; Conquest is the match.

- Three teams (Red / Blue / Green) in one 8-planet solar system. Teams
  spawn in separated Earth-orbit sectors.
- **No player limit.** Default bot spawn is **3v3v3**: bots fill each team
  to at least 3, humans join the smallest team and may exceed that number
  without limit (server performance is the only practical cap).
- No win condition, no timer. Score, discovery, planet orbit rewards and
  team territory (which planets your team currently holds orbit rewards on)
  are ongoing. Join/leave anytime; bots backfill teams.
- Discovery is shared within a team. Expedition escort, outer-planet
  contests and inner-system defence are team jobs.
- Why 3 teams instead of FFA or 2 teams: two teams snowball (winner keeps
  winning); three teams self-balance because the two weaker teams naturally
  pressure the leader, and every fight has a third-party risk. FFA remains
  possible as a room-code option for purists, but team Arena is default
  because discovery, fuel logistics and Neptune expeditions are better
  with teammates. FFA lives in room-code Arena only.
- Score: existing score plus expedition bonuses — first discovery bounty,
  reaching/orbiting each planet (once per life per planet), outer-system
  survival time. Leaderboard shows discovered-planet count.
- Planet orbit rewards: refuel while orbiting a discovered planet; small
  mineral/gas trickle themed per planet (Mars minerals, Venus/Jupiter gas,
  Neptune best all-round). Orbiting must be contestable: you are slow,
  predictable and far from home.
- Bots: Beta 1 bots stay mostly in the inner system (Earth band, Mars,
  belt) with occasional Jupiter expeditions. Bots do not need Neptune AI
  for Beta 1; they must not break when humans go far.
- Death/respawn unchanged: Earth-orbit respawn, retained mass/tech rules.
  Dying at Neptune costs the expedition, which is the risk that prices it.

## 4. Solar Conquest: two systems, two teams

### 4.0 Joining: domination-style, no limits

Owner direction 2026-12-26: Conquest is like **diep.io Domination**, not a
locked team match. **You can join a Conquest game midway, free. Do not
limit it.**

- No lobby wait, no match-start gate, no player limit. Join anytime,
  leave anytime; the war is already running when you arrive.
- New joiners are assigned to the smaller team (bots backfill to 5v5
  default, humans unlimited beyond that) and spawn in their team's
  Earth band, or at an owned forward planet if the team holds one.
- Capture state persists while players come and go. When a star is
  captured, that system is conquered: victory announcement, scoreboard,
  then the two systems reset for the next conquest cycle with players
  staying in the room. No one is kicked to a menu.
- This is the difference from Arena: Arena 3 teams endless with no end
  goal; Conquest 2 teams domination with a conquer-the-star end goal,
  but both are drop-in/drop-out with no player limit.

### 4.1 Layout

```text
Team A star ---- A planets ---- Earth band A        Earth band B ---- B planets ---- Team B star
              (mirror layout, separated by interstellar gap)
```

- Two mirrored solar systems. Star centres separated far enough that the
  crossing is a real expedition (proposal: centres 16000 apart, each system
  uses the Arena layout compressed to Neptune ≈ 7000 so the gap is
  crossable with a grown planet + refuel stops at outer planets).
- Teams: Red/Blue, humans balanced on join, bots fill to equal size
  (default bots **5v5**, no player limit: humans may exceed 5 per team,
  bots only backfill a team below 5). Team spawn in own Earth band.
- Friendly fire off for damage; knockback from teammates still applies
  (gravity plays need it, griefing is a room-code problem first).

### 4.2 Conquest rules

Capture points: every planet, and finally the star.

1. A planet is **neutral** (outer planets), **owned** by a team, or
   **contested**.
2. To capture: stay inside the planet's capture ring (orbit band around the
   body) while no enemy is inside it. Capture progress fills over time
   (proposal: Mercury/Venus 20s, Mars 30s, Jupiter/Saturn 45s,
   Uranus/Neptune 60s — far planets are slow, valuable anchors).
3. Owned planets give: refuel for owners, resource trickle to owners,
   discovery of that system region, and a forward respawn option at owned
   outer planets (proposal: respawn at owned Jupiter/Saturn/Uranus/Neptune
   after death, with retained-mass rules unchanged).
4. **Star capture — easy to understand, exciting to do.** One rule:
   **stay in the glowing ring around the enemy star to capture it.**
   - Capture ring: inner orbit r 700–1000 from star centre, drawn as a
     bright team-coloured ring with a progress arc around the star.
     Everyone can see capture progress from anywhere on the system map.
   - Progress fills while attackers are in the ring and no defender is:
     1 attacker = 90s, each extra attacker +50% speed, cap 3x.
   - Defender enters ring = capture pauses (contested). Defender does not
     need to kill attackers, only enter and push them out / into the star.
   - No attacker in ring = progress decays slowly, checkpoints lock at
     25% / 50% / 75% so a heroic push is never fully wasted.
   - Announcements at 25/50/75/90%: "Red is capturing Blue's star — 75%!"
   - 100% = system conquered, victory, reset cycle, players stay.
   That is the whole mechanism. No buttons, no items, no menus: fly into
   the ring, survive gravity and defenders, hold it.
5. Win also by score at time limit (proposal: 45 min): planets owned +
   star-capture progress + kills. Early win only by star capture.
6. Comeback: losing team respawns faster and its star capture ring is
   harder to hold (defender respawn in Earth band is close to the ring).
   No stat buffs; geography is the comeback mechanic.

Why the star ring is inner orbit: attackers must fight inside the defender's
gravity well, near the Collector zone, where every knockback, recoil and
rocket shove can send them into the star. Defenders do not need to out-DPS
attackers; they need to break orbits, drain thruster gas, and let the star
finish the kill. That is the mode's identity:

> **Conquer their solar system. Make them fall into your star.**

### 4.2b Leaderboard and team identity

- Name colour indicates team everywhere: leaderboard, overhead name,
  minimap/system map, kill feed, capture announcements. Team colours are
  Red / Blue / Green (Arena) and Red / Blue (Conquest), distinct from
  planet/building colours and readable on the dark background.
- Leaderboard groups by team first (team score header in team colour),
  then players inside the team by score. Arena shows 3 team sections;
  Conquest shows 2 plus capture progress (planets held, star progress).
- Room-code Arena is FFA: no team colours, single ranked list as now.
- Bot names keep the `(bot)` suffix in team colour.

### 4.2c Teammate body collision

**Yes, teammates still collide physically. No, they take no collision
damage from each other.**

- Bodies are bodies: two Earths cannot occupy the same space, teammate or
  not. Removing teammate collision lets a whole team stack inside one
  capture ring / one orbit point as a single super-planet, which breaks
  capture, Collector and sun-push gameplay.
- Friendly collision damage = 0. Friendly shove is softened (reduced
  impulse) so accidental bumps do not grief, but deliberate positioning
  still matters near a star.
- Enemy collision keeps full damage/impulse: shoving attackers sunward is
  a core Conquest defence.

### 4.3 Defender/attacker tools (existing mechanics, new meaning)

- Rocket splash knockback, collision shoves, turret recoil: orbit-breaking.
- Laser gas cost and thruster gas: defenders drain attacker gas; an attacker
  with no gas in the inner system is dead by gravity, not by damage.
- Shield upkeep: attackers far from mineral income cannot keep shields up
  forever; defenders refuel/repair at owned planets.
- Emergency overdrive: the attacker's last save, battery-limited. Defenders
  bait it, then push again.
- Satellites/drones: discovery, ring defence, mining income for upkeep.
- Collector: attackers refuel in the defender's inner zone at maximum risk,
  or retreat to captured outer planets. Logistics is the siege.

### 4.4 Bots in Conquest

Beta 1 bot jobs, in priority order: defend own inner system, capture neutral
outer planets, escort/attack in a group when team is ahead, retreat to refuel.
Bots do not need perfect strategy; they must (a) never idle, (b) contest
capture rings, (c) push sunward when defending, (d) not suicide into stars
without pressure. Team bots share discovery.

## 5. Implementation plan

### Phase 0 — proto8 finish (now)

- Final playtest, bug fixes only. Documentation frozen (this file included).
- Acceptance: user confirms proto8 feel; no known crash/flicker/kill bugs.

### Phase 1 — world model foundation

- World definition table (bodies, orbits, density, colours) in client +
  Worker, generated from one list; deterministic ephemeris from server time.
- Render planets/orbit rings/names; solid collision; laser blocking;
  projectile collision; fog/vision rules for large bodies.
- Arena layout switch behind protocol 9; far boundary/belt moved;
  spawn band = Earth orbit; bots constrained to inner system.
- Acceptance: fly Earth → Mars → Jupiter; planets move; collision/laser/
  rocket behaviour correct; FPS unchanged on website benchmark.

### Phase 2 — discovery + fuel navigation

- Discovery state (personal Arena / team Conquest), Observatory scan,
  satellite probe, system map, expedition fuel readout, planet orbit
  refuel/rewards, discovery bounties/announcements.
- Acceptance: Neptune is findable only via scan/probe; expedition fuel
  maths matches actual drain; return-leg warning is truthful.

### Phase 3 — Solar Conquest mode

- Team assignment/balance, mirrored two-star world, capture rings/progress,
  owned-planet benefits, forward respawn, star capture win, score/time
  limit, team discovery, bot team jobs, mode select UI + room codes per mode.
- Worker validation for team/capture/discovery claims; capture state is
  server-owned, never client-claimed.
- Acceptance: full match playable with bots filling teams; star capture
  win triggers; defenders can kill by sun-fall; no capture without presence.

### Phase 4 — Beta 1 polish

- Balance pass on distances/periods/capture times/bounties from real matches.
- Tutorial/help text for discovery, expedition fuel and Conquest rules.
- Version history + documentation updated; Beta 1 announced as protocol 9.

## 6. Risks and open decisions

| Risk / decision | Proposal | Needs |
|---|---|---|
| Outer distances make travel boring | Gravity assists, planet refuel stops, expedition readout, discovery race | Playtest timing Earth→Neptune |
| Neptune period too slow/fast | Kepler-shaped periods, tune Mercury minutes / Neptune tens of minutes | Playtest |
| Capture ring camping | Ring is an orbit band, not a point; progress needs uncontested presence; defenders respawn close | Match test |
| Star capture impossible/too easy | 90s cumulative, decay, inner-ring geography | Match test |
| Client authority cheating capture | Capture/discovery server-owned in Worker | Phase 3 validation |
| Performance: 16 bodies × collision/projectiles | Deterministic positions, broad-phase by distance, gas-giant-only local gravity first | FPS benchmark |
| Bots crossing interstellar gap | Bots defend/capture locally first; crossing only in groups when ahead | Bot playtest |
| Team size / match length | No player limit either mode; Arena bots default 3v3v3, Conquest bots default 5v5; Conquest 45 min score fallback | Playtest |
| Colonisation / building on planets | Not Beta 1. Capture + orbit benefits only | Later decision |

## 7. Non-goals for Beta 1

- No colonisation, no planet destruction, no new building/tech tree branch
  (Observatory and Satellites gain jobs instead).
- No autopilot. Navigation and orbit control stay skill-based.
- No accounts/stats/matchmaking beyond room codes and Arena.
- No third mode until Conquest proves fun.

## Score system — calibrated highscore

Score is a goal, not a resource counter. Old formula (400 + minerals +
2x gas + 60/tech) inflated with hoarding and made discovery worthless.

New score, same formula player/bot/server:

- Base 1000.
- Economy, diminishing: 8*sqrt(minerals) + 12*sqrt(gas). Hoarding
  10,000 minerals is worth 800, not 10,000. Spend it or explore.
- Built buildings 150 each, researched tech 250 each.
- Growth: 400 per slot above 5, plus 300 per mass doubling.
- **Discovery, scaled by expedition difficulty:** Mercury 500,
  Venus 700, Mars 1,200, Jupiter 2,500, Saturn 4,000, Uranus 6,500,
  Neptune 10,000. Full system discovery = 25,400.
- Special resources: each unit worth discovery/10 of its planet
  (Neptune Deep Exotic 1,000/unit, Mercury Heat Alloy 50/unit).

Calibration targets:

| Score | Meaning |
|---|---|
| ~1,500 | fresh spawn, basic economy |
| 5,000 | competent: built up, inner planets found |
| 15,000 | strong: Jupiter/Saturn expedition, real fleet |
| 40,000 | expedition master: full discovery + special stockpile |
| 100,000 | legendary: long survival, outer-system farming, conquest wins |

Next score sources to add with Conquest: planet capture, star capture
progress checkpoints, kills scaled by victim score, team score total.

## Landing, moons, research expansion

- **Landing:** park on a discovered planet (close + slow relative speed,
  no thrust) to land. Landed extraction: special resource 4x orbit rate
  plus minerals. Thrust takes off. Landed = exposed target, no hiding.
- **Roaming moons:** 6 moons roam the system. Stay within 260 for 10s to
  capture. Captured moon orbits you and grants **+3 building slots**.
  **Limit 1 moon per player.** Stealable: another player can capture it
  off you the same way, you lose the 3 slots. Death releases it.
- **Research expansion (expedition branch, next):** Landing Gear
  (faster extraction), Moon Tether (faster capture, moon shield),
  Deep Scan (observatory reveals outer planets faster), Expedition
  Tanks (fuel cap +), Solar Sails (Collector range), Anchor Warfare
  (capture structures faster). Each unlocks a verb, not just +stats.

## Conquest star structures, spacing, the void between

Conquest suns are artificially modified: **you do not capture the sun
directly. Each sun has 3 orbiting Stellar Anchors, conquer all 3.**

1. **Aegis Anchor** — shield pylon. While enemy-held, other anchors take
   half capture speed. Subtle self-defence: slow pulse that pushes
   attackers outward.
2. **Lance Anchor** — defence turret. Slow, telegraphed laser shots at
   the nearest attacker in ring. Dodgeable, not aimbot.
3. **Crown Anchor** — control core. Capture last, longest hold.

Capture each anchor with the same ring rule: stay in its ring,
defender entry pauses, checkpoints lock. All 3 = system conquered.
Anchors orbit at r 800 / 1000 / 1200, spaced 120 degrees, so attackers
must rotate around the star and defenders must choose where to stand.

**Spacing:** Conquest systems are compressed (Neptune ~6000) with star
centres **14,000 apart**. Earth-to-enemy-anchors is roughly 12,000 units:
about 3 minutes at cruise, less with slingshots. Long enough that an
attack is a commitment, short enough that respawn defence matters.

**Between the systems: the Void.** A 2,000-wide band with no star
gravity dominance: roaming moons, asteroid fields, gas nebula pockets
(refuel ambush points), and derelict structures. Crossing is where
expeditions get intercepted. Midpoint gravity cancels: drift, plan,
burn.

## Landing damage and battle score

- **Bad landing costs damage.** Approach speed toward planet surface:
  under 14 = rough touchdown, no damage; 14-24 = landable;
  24-42 = hard landing, 1.4 hp per excess speed; over 42 = crash,
  3.2 hp per excess speed, capped 220. Skill is matching planet
  velocity, not just touching it.
- **Battle score:** damage dealt 0.6 score per hp (capped 120 hp per
  hit event, no farming a tank forever), kill bonus 300 + 8% of victim
  score. Killing a 15,000-score player = 1,500. Battle, exploration,
  economy and growth are separate score pillars; no single pillar
  reaches legendary alone.
