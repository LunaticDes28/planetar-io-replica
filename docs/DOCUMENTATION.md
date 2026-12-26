# planetar.io-remake — Documentation

**Project:** planetar.io-remake (repository name remains
`planetar-io-replica`; renaming is a pending owner decision because it changes
clone/remote URLs).
**Live:** https://planetar-io-replica.pages.dev/
**API:** https://planetar-api.tsaisteven1119.workers.dev/health
**Current build:** `2026-12-26-proto8-satbalance`, protocol 8, minProto 8.
**Status:** proto8 almost finished; Beta 1 in preparation/design.

Related: [`../README.md`](../README.md) ·
[`../CHANGELOG.md`](../CHANGELOG.md) ·
[`BETA1_DESIGN.md`](BETA1_DESIGN.md)

## 1. Operating rules

1. **One codebase.** GitHub `main` is the single source of truth. Cloudflare
   Pages serves `index.html`; the Worker serves multiplayer. The Muse
   artifact is an iframe wrapper around the website, never a fork. Forking
   caused the 2026-12-25 "something updated, something not" defects.
2. **Website is the benchmark** for runtime, visuals and FPS. The Muse
   iframe is capped near 30fps; do not optimise the website to chase it.
3. **Vanilla first, overrides labelled.** Mechanics follow the original game
   where verified by decompilation or Wine VM play. Deliberate changes are
   labelled OVERRIDE in code comments and here.
4. **Player = bot numbers.** Weapon damage/rates, production costs, upkeep,
   HP and fuel rules are identical for players and bots. Bot *behaviour*
   (aim lead, stance, navigation, sun-peaceful recoil gate) may differ.
5. **Push and verify.** Every finished change is pushed, Worker deployed if
   `worker.js` changed, and Pages + API build ids checked live before it is
   reported as live. Blockers are reported immediately, never silently stalled.
6. **Art:** m28 flat-polygon style. Symmetrical smooth buildings, flat fill,
   darker shade stroke (`shade(fill, .81)`), no near-black borders, no glossy
   sprites. Cards are square and icon-dominant; cost top-left, energy
   bottom-left, name at bottom. Card text size is not tuned unless it does
   not fit.

## 2. Architecture

```text
GitHub repo (single source)
  index.html   client: canvas render, simulation, UI, sprites, solo bots
  worker.js    Cloudflare Worker + Durable Object Room
  README.md / CHANGELOG.md / docs/
        |
        +-- Cloudflare Pages   planetar-io-replica.pages.dev  (client)
        +-- Cloudflare Worker  planetar-api...workers.dev     (multiplayer)
        +-- Muse artifact      iframe wrapper around Pages    (preview only)
```

### Client (`index.html`)

- Vanilla JS + canvas, no build step. Fixed-step simulation (`H_STEP = 1/60`)
  with render interpolation.
- Modes: Arena (public room), Singleplayer (8 local bots), Room code.
- Player planet is client-simulated; damage to other planets is predicted
  locally at projectile surface hit and confirmed through the Worker.
  A predicted HP ceiling prevents stale snapshots from re-adding HP
  (deduct → readd → deduct flicker, fixed in proto8).
- Projectile bodies: bullets/rockets are physical bodies; damage, knockback
  and FX happen at actual surface contact, never pre-launch estimation.
- Update pill: when the API reports a newer build, the client offers a
  cache-busting reload. Respawn never reloads.

### Worker (`worker.js`)

- Cloudflare Worker with Durable Object `ROOMS` / class `Room`, WebSocket
  hibernation, SQLite-backed event log.
- Rooms: public `ARENA`, private room codes. Identity/session restore,
  duplicate-tab handling, name de-duplication, idle extrapolation, tombstone
  restore with dead/sun-crashed guard.
- Server bots: 8 bots simulated in the Worker for room modes with the same
  economy/weapon/cost rules as players; abstract production timers for
  satellites/drones, projectile bodies for bot shots.
- Validation: payload clamps, weapon slot/tech checks, damage caps, rate
  buckets (events 30/s, pair damage 600/s, received 900/s), shot relay dedup.
- Protocol: `proto` / `minProto` in health and snapshots. Beta 1 bumps to 9.

### Known architecture limits

- Human planet state is still substantially client-authoritative (validated
  and clamped, not fully server-simulated). A shared simulation core is the
  long-term fix; it is not required for Beta 1 if validation is extended to
  teams/capture/discovery.
- Bot satellites/drones in room mode are abstract timers + projectile events,
  not rendered orbiting bodies for other players. Solo mode renders bodies.
- Bot laser does not yet pierce/block on asteroids like the player laser.
  Worker asteroids are not simulated identically to client asteroids.

## 3. World and physics (proto8)

| Constant | Value | Provenance |
|---|---|---|
| Sun radius | 525 | OVERRIDE scale (vanilla world is far larger) |
| Spawn planet radius | 50, grows to 150 at 15 slots | OVERRIDE scale |
| Asteroid belt radius | 2600, width 380 | OVERRIDE |
| Far boundary | Damage ramps 6000 → 7500, max 100 DPS | OVERRIDE |
| Gravity | `g(r) = 470 / r^0.7 + 50.6·exp(-(r-575)/170)`, accumulation `g/I`, `I = 4/3` | OVERRIDE tuned; vanilla `mu=800` in ms units |
| Entity mass | `radius² / 100 × density` | OVERRIDE, Beta 1 foundation |
| Earth density / mass | 1.0; mass 25 at spawn → 225 at max | OVERRIDE |
| Normal asteroid | Radius 10–32, density 0.8, mass ≈0.8–8.2 | OVERRIDE |
| Massive asteroid | Radius 50–75, density 1.0, mass 25–56.25, HP ≈850–1025, drops 24 pieces | OVERRIDE |
| Laser asteroid rule | Pierces mass ≤ 25; blocked by mass > 25 and planets | OVERRIDE |
| Collision | Swept disc collision, impulse, restitution ≈0.22, damage capped, shake ∝ damage | OVERRIDE; vanilla elastic impulse verified |
| Buildings | No individual HP/hitbox; all damage hits the planet | VANILLA |

Beta 1 replaces the single-star arena layout with orbiting solar-system
planets. Entity mass/density is the foundation for planet gravity, collision
and laser blocking there. See `BETA1_DESIGN.md`.

## 4. Economy and growth

- Spawn: 5 empty slots, minerals/gas starting stock, fuel 30:00.
- Passive minerals ≈1/s. Extractor +2.8/s, Ultra Extractor +7.5/s before
  energy efficiency. Gas Condenser 1.05/s, 2.1/s inside the belt.
- Energy: buildings generate/use per second; efficiency scales production,
  research, upgrades, converter and Collector. Battery stores surplus
  (5000mAs each, OVERRIDE; vanilla 1500) and covers deficit at full
  efficiency until empty. Rocket spike and emergency overdrive draw stored
  charge.
- Mass: vanilla scale. Spawn mass 15626, slot thresholds `(25×slots)²`,
  max 140625 at 15 slots. Mass Converter 320 mass/s, Quantum 416/s
  (VANILLA rates), consuming gas and energy.
- HP cap: 1000 at 5 slots → 1250 at 15 slots. Heal only from converters:
  Mass 15 HP/s, Quantum 22 HP/s. No base heal. Heal never resurrects hp≤0.
- Fuel capacity: **30 min at 5 slots → 60 min at 15 slots** (+3 min/slot).
  Fuel drain scales with mass; Collector refuels near the star
  (range 2150, exponential falloff, profitable in the unstable inner zone).
- Research: 16 technologies, upfront cost, no refund on cancel, paid research
  restarts free. Upgrades: 40s job, cost 4.5× minerals / 1.5× gas, converts
  every placed building of that type. Building an upgraded tier directly
  costs its normal base price.
- Demolish refund: 25% (VANILLA structure).
- Respawn: slots `5 + round((deathSlots-5)/3)` (death 15 → 9), retained mass
  formula, fixed tech unlocks at death ≥10 slots (Mass+Gas) and ≥13
  (+Thrusters+Fuel Collection). Respawn is direct, never via menu.

## 5. Combat and production costs

Weapon damage/fire rates are OVERRIDE balance. Vanilla turret ranges
(Kinetic 200, Machine 100), aim tolerance and firing power costs were found;
vanilla weapon damage was not isolated in decompilation.

| Weapon | Damage | Rate | Operating cost |
|---|---:|---:|---|
| Kinetic Turret | 15 | 0.20s | — |
| Machine Gun | 12 | 0.12s | — |
| Laser Turret | 5/tick | 0.10s tick | 1 gas/s per laser while firing |
| Rocket Launcher | 100, splash 50: 100→25 | 4s | 30 minerals + 15 gas + 600mAs spike, Battery required |
| Satellite | 6 | 0.8s | Production 40m + 10g, 90s life, cap 3/launcher; exploration-first, battle weaker than Fighter Drone |
| Mining Drone | +0.8 minerals/s | — | Production 30m, 90s life, cap 3 |
| Fighter Drone | 12 | 0.8s | Production 45m, 90s life, cap 3; the dedicated battle unit |
| Energy Shield | Blocks 25% | Passive tech | Upkeep 4 minerals/s; off at 0, recharge at 20 |

- Manual fire: every turret whose arc can aim at the cursor fires on its own
  cooldown. Barrel mouth and facing are calculated per slot; machine-gun twin
  mouths alternate. Barrel sway starts from the last in-arc angle.
- Rocket homing: predictive intercept, owner-avoidance waypoint, turn/boost
  ramp. Splash includes the owner if standing in the blast.
- Laser: thin blue core / cyan glow. Pierces light asteroids with entry glow,
  blocked endpoint blast on large masses and planets.
- Shield hysteresis: off at 0 minerals, upkeep stops, extractor income
  accumulates, shield recharges at 20 minerals. No on/off flicker.
- Bots use identical stats/costs/upkeep and fire per-slot. Bot-only behaviour:
  aim lead, fight/truce/flee stance, sun-peaceful recoil gate near the star,
  collect dive, upgrade/research sequence.

## 6. Buildings and research

21 buildings (ids 1–21; 21 = Geothermal Plant, OVERRIDE addition) and
16 technologies. Costs/power are in `index.html` (`BLD` / `TECH` tables) with
provenance comments. Notable overrides:

- Wind Turbine +50/s (vanilla +75). Battery 5000mAs (vanilla 1500).
- Geothermal Plant: invented building; 180 energy at full HP → 0 at 20% HP.
- Energy Shields: passive tech effect invented for the remake; balance above.
- Mining/Fighter Drones: tech existed as dead research until proto8-costs
  implemented production, orbit, mining income and fighter fire.
- Observatory/Magnet magnitudes are partly INFERENCE; verify against VM
  before presenting as vanilla.
- Kinetic/Machine firing power draw is known from vanilla/VM but not charged
  as a separate firing cost in the remake.

## 7. Provenance summary

### VANILLA (decompile / VM verified)

- Building/research tables and prerequisites, research upfront/no refund,
  upgrade duration 40s, demolish refund structure.
- Spawn mass 15626, converter 320/s, Quantum 416/s, slot mass thresholds.
- Camera zoom clamp `[0.017, 0.7]`, drop totals `mass/80` minerals,
  `mass/300` gas, fuel 30:00 at spawn, far damage 100/s.
- Buildings have no individual health. Research icons match building designs.
- VM build order and upgrade catalogue measured repeatedly
  (Wind→Super, Extractor→Ultra, Mass→Quantum, Kinetic→Machine).

### OVERRIDE (deliberate remake choices)

- Compressed world scale, sun 525, belt 2600, far boundary 6000–7500.
- Wind +50/s, Battery 5000mAs, upgrade job 4.5×/1.5× costs.
- All weapon damage/rates, production costs, shield effect/upkeep,
  geothermal plant, drone behaviour, emergency thruster overdrive.
- Entity mass/density model, laser pierce threshold, rocket splash.
- Collector curve/range, fuel capacity 30→60 min by slots, HP cap by slots.
- 8 bots, `(bot)` name suffix, respawn unlocks/formula tuning.

### INFERENCE / UNVERIFIED

- Vanilla weapon damage, turret manual-fire exact behaviour, recoil magnitude.
- Asteroid spawn mass/content initial values, thruster stored-field refill.
- Satellite/observatory/drone exact vanilla mechanics and dt units.
- Slot drag tolerance, server dt fixed vs variable in the original.

Decompilation is about 88% of target constant groups; remaining items have
diminishing returns versus VM measurement.

## 8. Verification discipline

- Syntax-check client script and Worker module before push.
- Push client to GitHub `main`; deploy Worker separately when changed.
- Verify Pages build id and API `/health` build/proto/minProto match.
- Comment-swallow defect class: an inline `//` comment once swallowed the
  rest of a line and silently killed collision/entity-mass code. Audits scan
  for code after `//` on the same line and verify call sites execute.
- User play reports outrank builder claims. Screenshot/video evidence of a
  defect reopens the fix even if a harness passed.

## 9. Known gaps before Beta 1

1. Bot laser asteroid pierce/block parity (worker asteroid simulation).
2. Room-mode bot satellites/drones are abstract, not rendered bodies.
3. Human state not fully server-authoritative; validation must grow for
   teams/capture/discovery in Beta 1.
4. Observatory/magnet exact magnitudes; kinetic/machine firing power cost.
5. Documentation of every proto8 micro-build is in `CHANGELOG.md`; code
   comments remain the finest-grained record.
6. Repo/Cloudflare naming still says `replica`; project name is
   planetar.io-remake.

## 10. Next: Beta 1

Arena becomes a full 8-planet solar system and a second mode, Solar
Conquest, adds two solar systems and two teams. Full design, numbers,
architecture and implementation phases: [`BETA1_DESIGN.md`](BETA1_DESIGN.md).
