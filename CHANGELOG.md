# Changelog — planetar.io-remake

Version history for the remake. Dates/times are HKT. Build ids in the client
look like `2026-12-26-proto8-fuelcap`: date + prototype generation + change slug.
Protocol version is separate (`proto` / `minProto` in the API health response);
clients older than `minProto` are told to reload.

> Honesty rule: a version row says what changed and how it was verified.
> "Deployed" means Pages + API build ids were checked live. It does not mean
> the user has accepted the feel in play; acceptance is stated separately.

## 2026-12-27-beta1-moon13

- Trajectory uncertainty treatment: alpha fades exponentially with
  prediction progress (near solid, far faint), post-first-bounce
  segment much fainter (x0.32, later bounces fainter still), impact
  markers hysteresis-smoothed (jitter <6 ignored), horizon shortens
  after bounce (75s, grazing/chaotic 28s). Readable uncertainty,
  not fake stability.

## 2026-12-27-beta1-moon12

- Removed floating 'ballistic trajectory - no thrust' world label
  (overlapped moon/labels); trajectory assumes no thrust input,
  stated in help/docs only.

## 2026-12-27-beta1-moon11

- Empty message placeholder hidden: #msg pill no longer renders its
  padded alpha background when it has no text; empty/whitespace chat
  bubbles are filtered before drawing. Audited other placeholders
  (netBanner, haltOverlay, destroyBox, slotTip already display:none
  until active).

## 2026-12-27-beta1-moon10

- Kinetic fork lock-in permanent: after choosing Twin or Defense the
  fork leaves the upgrade list (normal and sandbox), selection
  cleared, build menu only chosen path, existing converted. Worker
  enforces stored upgChoice (later switch payloads ignored, other
  path slots converted back), persisted/restored via player state;
  respawn resets. Empty upgrade target box replaced with labelled
  placeholder / completion message.

## 2026-12-27-beta1-moon9

- Owned moon single label + health bar only (750/750 number removed,
  duplicate Moon/HP stacked text fixed: one draw source).
- Shield dome hex visibility raised (pale yellow fill/stroke/shimmer)
  with delicate thin rim, curvature preserved, no flat sheet.
- Trajectory: bounce cooldown only blinds the body just bounced off
  (line no longer passes through other masses); red only final
  approach to fatal sun, amber bounce / green landing / red sun
  markers one per real impact, sun marker at surface. Flicker
  stabilized: quantized timestep ladder, landing hysteresis
  (enter 18/26, exit 22/30), grazing-bounce hysteresis, displayed
  path blended with previous frame. Headless frame deviation
  8.613 -> 3.413 units.
- Gravity field: single dashed ring + label (triple strain rings and
  arc streams removed).
- Satellite Launcher hazard gate stripes full gate width, period
  11.5 divides 46 gate / 23 halves, aligned ends in card sprite and
  in-game gate overlay.

## 2026-12-27-beta1-moon8

- Moon capture break by heavy collision: closing speed >=55 enemy
  planet, >=45 massive asteroid, >=35 solar body (or >60 deep solar
  overlap) knocks an owned moon out of gravity capture. Moon released
  with orbital tangent velocity + 35% impact velocity, blending back
  to roaming over 6s; owner loses moon slots and moon buildings are
  destroyed. Warnings near threshold (40/32/25). 20s post-capture
  grace (damage only, capture holds) and 15s recapture cooldown so
  break/recapture is not instant or trivial. Normal small collisions
  only HP damage as before. Headless threshold cases 9/9 PASS
  (below/at each threshold, grace, roaming, slot/building clearing,
  release velocity, cooldown).

## 2026-12-27-beta1-moon7

- Moon HP 750 (roaming and owned), health bar when owned or damaged,
  capture does not reset HP. Regen 1/s owned after 10s without damage;
  Mass/Quantum Converter heal shared: planet full rate (15/22 per s),
  owned moon same rate capped 750 — converter is main repair.
  Destroyed at 0: explosion, moon slots+buildings lost, owner loses
  moon, respawns roaming at its orbit after 120s at full HP, toast.
  HP synced via moonHp (Worker clamped 0-750).
- Moon collisions universal: asteroids bounce/shatter and damage moon
  scaled by closing speed; enemy planets push-out/bounce, both take
  closing-speed damage with crash FX (owner exempt, orbit clears);
  solar bodies grind heavy damage with warning (scripted moon cannot
  be pushed out), sun 60/s; drones/satellites push-out/reflect and
  damage moon on hard impact; bullets hit moon hitbox (friendly fire
  exempt), rocket splash damages moon. Moon body indestructible in
  position, HP/buildings vulnerable.
- Trajectory physics audit: prediction shares accel() with real
  physics (sun gravity, solar+moon gravity, momentum-inertia division,
  body positions advancing with prediction time, own moon moving).
  Fixed gaps: asteroid bounce predicted, safe-landing stop at surface
  (green marker), far-boundary danger stop, adaptive substeps near
  bodies, ballistic/no-thrust label while thrusting. Satellite/moon
  capture assist does not apply to player trajectory (flagged).
- Trajectory vs mass bodies: line stops at sun surface (fatal, red
  impact marker), never through sun. Solar bodies, moons and enemy
  planets: predicted crash bounce (restitution .7 normal, tangential
  scrub to .45) applied in prediction, line continues only with
  calculated post-crash velocity, impact point marked, max 3 bounces.
- Drone factory on moon transit: deploy at moon factory just outside
  surface, initial velocity owner + moon orbital tangent + slot spin,
  velocity-field steering with centripetal feedforward blends to
  planet orbit ring, moon/planet avoidance, seamless handoff to
  fighter idle/seek or mining work; return transit re-engages when
  far from ring with no external target. Headless 8 phases x both
  kinds: settle 1.0-6.3s, min planet centre 277 (surface 200),
  min moon centre 64 (collision 62).

## 2026-12-27-beta1-moon6

- Defense Turret damage 20 (supersedes moon5's 15 before it deployed),
  reload unchanged: fighter hp50 = 3 hits, satellite hp60 = 3, mining
  hp40 = 2. Priority verified/extended: rockets > fighter drones >
  satellites > mining drones.
- Mining drone absorption: shards within 190 are dragged toward the
  drone by an accelerating mini-magnet pull with tangential damping,
  shrink as they near, and are absorbed on contact (<18) with a small
  clean burst. No instant vacuum vanish at 70 / collect at 26.

## 2026-12-27-beta1-moon5

- Defense Turret damage 10 -> 15, reload unchanged (0.3s per turret
  aggregate). Fighter drone hp50: 5 hits -> 4; satellite hp60: 6 -> 4.
- Defense animation alignment: tracer now spawns at the barrel tip
  (tip offset corrected 52 -> 64 sprite units: barrel top y-36 vs ball
  centre y+28; was spawning at ball centre), barrel angle computed from
  the muzzle to the lead point so barrel = aim, muzzle flash at the tip,
  impact ring/sparks timed to tracer arrival.
- Orange effects cleaned: fighter drone muzzle is a small clean burst at
  the nose (was orange burst at drone centre), drone hit flash is a small
  white flash (was orange circle), and impactFx globally (planets,
  asteroids, drones, satellites, rockets) is small white/yellow sparks +
  small flash scaled by damage, no orange ring/aura. Shield ripple stays
  pale yellow.

## 2026-12-27-beta1-moon4

- Sandbox upgrades list bug: completed instant upgrades stayed as options
  because the sandbox list was hardcoded to all six upgrade bases. Now
  completed non-fork upgrades leave the list immediately (selection
  cleared, panel re-renders); Wind chain keeps Super->Ultra available
  after Wind->Super and completing Super->Ultra also completes Wind.
  Kinetic fork stays listed and switchable, current Twin/Defense choice
  marked "current" with a white outline.

## 2026-12-27-beta1-moon3

- Sandbox owned moon was invisible from spawn: a comment-swallow on the
  preset line ate moonSlots/myMoon/camera setup, so no owned moon existed
  and capturing a moon at 15 slots added 0 moon slots, leaving the captured
  moon drawn nowhere (owned moons are skipped in the roaming loop and the
  disc was gated on moonSlots). Fixed the swallow; owned moon disc now
  renders whenever a moon is owned, moonSlots or not; capture limit toast
  is deterministic and no capture progress starts while a moon is owned.
- Drones deploy immediately at full size on the factory side, just outside
  the surface, first steering target outward to the orbit ring (was: spawn
  at factory, orbit angle unrelated to factory, straight steering chord
  through the planet disc = immediate own-surface crash). Propulsion thrust
  capped at 160 u/s^2 against full sun+planet gravity (sun g ~1.0 at Earth
  band, planet surface g <=4.7); own-surface avoidance propulsion inside
  radius+84; own planet impact no longer damages the drone. No growth
  phase, no tangent-orbit script, no anti-gravity.
- Gravity Tractor field: removed the 3 straight blue pull lines; field is
  dashed boundary + rings pulsing inward + curved arc streams sweeping
  tangent-ward.
- Shield dome: animated spherical hex shell (radius planet+16, orthographic
  projection, cells foreshorten toward rim, one consistent bend, slow
  rotation), delicate thin lines, low-alpha base, brightness at rim/glow/
  shimmer, pale shiny bright yellow palette (#fff8c9/#fff3a6/#ffe45e/
  #f5c518, no cyan in generator/dome/ripple), impact ripple rings expand
  from hit point. Buildings protrude above dome.
- Moon gravity: roaming + owned moons join planetGrav, same
  mu=density*r^3*0.0125 formula, density 1.1 (rocky, Venus-like), mu 1518,
  surface g 0.66, escape 7.9, influence 336. Owned moon at max size orbits
  380 away, outside its own influence on the owner; at spawn size pull on
  owner ~0.02, negligible. Worker parity for roaming moons; owned-moon
  gravity client-side only.
- Capture swing: heavy moon enters tangent capture orbit with damped
  oscillation (radius wobble up to 95, angle-rate wobble, both decaying
  with progress squared to stable orbit at capture, no teleport); tractor
  field rings distort/strain with the swing and relax as it settles.
  Satellite capture: no swing (too light); swing + screen sway moon-only.
- Capture camera sway: subtle low-frequency screen swing during moon
  capture, max 7 screen px at full instability, damping to zero at
  capture, Focus camera only (Free pan untouched).
- Satellite capture strengthened: assist over whole influence (r*7),
  ceiling rel speed 240 (realistic launches 70-200; old ceiling was 51
  Mercury / 65 Venus, never triggered in play), capture radius r+1200,
  toast on entering influence. Headless intercepts: Mercury rel 70/150/200
  captured in 10/6/7s, Venus 34/27/20s; >240 flybys escape. Clean capture,
  no swing (light object).
- Fog: enemy satellites clipped to vision union like bodies, no red
  beacon/label for other players' satellites; own always visible.
- Verified: node --check client+worker, comment-swallow grep, headless
  drone release sim (8 angles x mining/fighter, min distance 257/293 vs
  collision radius 214 over 10s). In-play feel unverified.

## 2026-12-27-beta1-moon2

- Owned moon orbit radius is now planetRadius+180 (380 at max size; was fixed
  190, inside a 200-radius sandbox planet — moon sat on the ground). Moon
  tangent velocity = orbitR*0.5, satellite moon-spin escape uses it.
- Moon-slot buildings physically sit on the moon: 3 slots 120 degrees apart
  at ring 62 from the moon centre, outward orientation, rotating with the
  moon orbit; moon disc occludes their bases. One central slotGeom helper
  routes rendering, click/build/armed-card, hover, drag/swap, demolish box,
  turret ball/muzzle/arc, collector beam, satellite launcher emerge, drone
  factory spawn and defense range. Planet slot angles now use planet-slot
  count only (no gap). Remote moons sync via moonAng/moonPhase (Worker
  passthrough + slotGeomOf parity for muzzle/arc validation).
- Building 34 renamed Ultra Battery; static green/yellow cores painted into
  b14/b34 sprites so upgrade/build cards show the core (in-world dynamic
  charge fill unchanged).
- Sandbox: no upgrades pre-done (preset Kinetic, fork is user's choice),
  upgrade jobs instant and free, every upgrade base selectable regardless of
  placed tier, fork switchable; converts placed buildings of any chain tier.
  Research techs remain unlocked in sandbox.
- Drones: mining shot no longer flashes the whole drone (small nose muzzle
  burst); fighter drones seek nearest enemy planet within 900 of owner and
  hold a ring at enemy radius+90 (were orbit-only, shooting only if an enemy
  came within 430 of the drone); drone-planet impact at closing speed >18
  damages both drone and enemy planet (was >35, drone only).

- Bots field rockets/drones: BOT_WISH moves Battery→Rocket Launcher up and
  Fighter Drone Factory before Mining; BOT_TECH_SEQ researches Rockets right
  after Lasers and Mining/Fighter before Shields/Geo/Gravity (client+Worker
  parity); upgrade-saving no longer blocks rocket/fighter builds. Sandbox
  bots start with a full loadout incl. Rocket Launcher + Fighter/Mining
  Drone Factories, charged battery, staggered rocket cooldowns, so Defense
  Turret interception is testable. Fixed comment-swallow that skipped bot
  rocket battery-spike deduction.

- Planet stroke loss: damage flash was drawn after buildings/overlay with a
  white fill + white rim stroke, washing out the segmented rim and building
  base strokes on other planets. Flash now draws under the overlay at alpha
  .30 with the segmented rim redrawn on top (planetRim). Fog-clip boundary
  still cuts strokes by design (fixed fog logic); no shield bubble/team ring
  exists in drawPlanet.
- Sandbox bot respawn restores maxed state via sandboxBotMax (mass 271854,
  15 slots, full tech, rocket + fighter/mining factory loadout, 99999
  resources, HP1250, fuel 3600, charged battery). Sandbox is local-only;
  Worker arena/room bots keep normal respawn.

- Moon capture tangent motion: once progress starts, the moon leaves its
  roaming orbit and spin-orbits the player tangentially (omega 0.5, like a
  satellite), spiralling from capture distance to owned orbit radius
  (planetRadius+180) as progress goes 0->10; completion is seamless (phase
  set from capture angle). Leaving the field releases it with a 2s smooth
  blend back to the roaming orbit, no teleport. Rendering, collision and
  field distance share the capture state position.

- Satellite planet capture was practically impossible: launch 150 + owner
  velocity vs escape 25-78 in the capture zone, bound-energy only, station
  keeping 0.18. Capture assist now: inside r+700 and relative speed under
  2x escape, velocity blends toward circular orbit at 0.4/s until bound;
  faster flybys still escape. Captured station-keeping 0.35, dashed ring +
  planet label on captured satellite, capture toast already existed.
  Headless sim (entry at r+500, tangential): before assist 1.2-1.9x escape
  never bound (Mars/Jupiter/Venus); with assist bound in 1.0-3.5s and held
  orbit. Escape at capture edge: Mars 24.6, Venus 32.2, Jupiter 63.1;
  assist ceilings 49/64/126.

- Uniform planet gravity audit: accel() already applied mu=density*r^3*0.0125
  (tapered, influence r*7) to every verlet entity — player, client bots,
  remotes, asteroids, shards, bullets incl. defense, rockets, satellites.
  Satellites were double-counted (verlet + explicit mu add); explicit add
  removed. Drones had no gravity: now sun+planet gravity via accel(), steering
  is propulsion on top, drone velocity is real dvx/dvy. Worker bots and
  projectiles had sun-only gravity: planetGravOf parity added. Roaming moons
  remain scripted solar orbits (exception: they are bodies, not entities).

- Verified: node --check client+worker, comment-swallow grep, headless
  geometry + moon-slot click test. Not yet user-verified in play.

## 2026-12-27-beta1-moon1

- Moon slots: the +3 captured-moon slots are tracked by index (`moonSlots`,
  synced + restored; mass growth appends planet slots after them), marked
  with a dashed pale ring + crescent. Sandbox starts with an owned moon,
  moon slots 13-15, Gravity Tractor on a planet slot, energy 574 vs 450.
- Moon building modifiers (moon slots only): Extractor 2.8→4.2, Ultra
  7.5→11.25 minerals/s; Gas Condenser 1.05→0.63 (belt 2.1→1.26);
  Observatory vision 1600→2200; Wind 75/100/125→25/35/45; Geothermal
  marginals halved (planet plants take first marginals, moon plants later
  ones halved); Solar ×1.5; Kinetic/Twin/Laser zero recoil; Rocket launch
  30/15→18/9; Satellite launch 40/10→24/6 and spin-orbits the moon
  (moon.r+40) before escape, inheriting moon orbital velocity (owner +
  95 tangent) + 150, escape paths crossing the owner disc rejected;
  Collector +50%; Battery capacity −20%. Gravity Tractor banned on moon
  (build, armed-card and drag-swap blocked).
- Battery upgrade: Battery → High-Capacity Battery (building 34), upgrade
  450 minerals/100 gas, capacity 12000mAs (9600 on moon), build cost
  150/75, same tank art with bright yellow `#ffe600` charge core. All
  battery sites count 14+34 (client + Worker).
- Moon capture fix: field radius is now surface-relative
  (planetRadius+260, was centre 260 leaving a 12-unit shell at max size);
  rate by surface distance, clamped ≥0.5/s inside the field; field visual
  boundary/rings match.

## Current: proto8 (almost finished)

**Latest build:** `2026-12-26-proto8-fuelcap`, protocol 8.
Proto8 is the long balance/polish generation: projectile bodies, equal
player/bot weapons, production costs, entity mass/density, emergency thruster
overdrive, drones actually producing, shield upkeep with hysteresis, and fuel
capacity scaling 30 → 60 minutes. Beta 1 preparation (8-planet Arena + Solar
Conquest) is documented in `docs/BETA1_DESIGN.md`; it is not implemented yet.

### Proto8 detailed builds, 2026-12-26

| Build slug | Change |
|---|---|
| `proto8-emergency` | Emergency thruster overdrive to 150% when sun-falling, battery spike drain, expanded thruster pad with 100%/150% rings, Collector range 1750 |
| `proto8-botname` | Bot display names get `(bot)` suffix |
| `proto8-muzzle` | Worker bot turret muzzle at actual slot position; client rotation-phase correction |
| `proto8-fogtraj` / `proto8-trajfix` | Fog culls bullets/rockets/laser/effects; trajectory closes smoothly with no kink/gap |
| `proto8-bulletzoom` | Bullets are world-sized and scale with zoom like Earth |
| `proto8-mass` | Vanilla mass scale: spawn 15626, converter 320/s, Quantum 416/s, slot thresholds `(25×slots)²`, max 140625 |
| `proto8-spin` | Thruster Earth spin smoother/slower: max 0.55 rad/s with angular acceleration limit |
| `proto8-mouth` / `proto8-aim` | Bullets/laser/rocket spawn at calculated barrel mouths; twin machine-gun mouths alternate; barrel facing solved mouth → clicked target |
| `proto8-peace` | Bots peaceful near sun with recoilable weapons; Collector buffed globally |
| `proto8-round` / `proto8-short` | Energy HUD integers; capacity HUD shortened to battery icon + mAs |
| `proto8-flash` | Muzzle flash traces barrel opening; other planets crashing into sun explode |
| `proto8-hpfix` / `proto8-geo` | HP deduct→readd→deduct flicker fixed with predicted ceiling; Geothermal id21 sanitizer fix |
| `proto8-coll3` | Collector buffed again (rate > range); thruster panel text one line |
| `proto8-kill` | Bot-won't-die fixed: damage rate buckets raised to legitimate DPS; predicted kill explosion |
| `proto8-hp0` (earlier) | Converter heal cannot resurrect hp≤0; enemy projectile bodies relayed |
| `proto8-sway` | Barrel sway starts from last in-arc angle, no jump back to centre |
| `proto8-hp1000` era | HP cap unified player=bot; weapons nerfed; Machine Gun bullet raised step by step |
| `proto8-spike` | Emergency spike drain 75 → 125mAs/s per thruster |
| `proto8-respawn` | Respawn button respawns directly, never reloads to menu; dead/sun-crashed cache cannot restore |
| `proto8-equal` / `proto8-equal2` | Exact weapon stats player=bot: Kinetic 15/0.20s, Machine 12/0.12s, Laser 5/0.10s tick, Rocket 100/4s, Satellite 10/0.8s; bots fire every in-arc turret per slot |
| `proto8-hpscale` | HP cap 1000 at 5 slots → 1250 at 15 slots |
| `proto8-laserpierce` | Laser sweeps through light asteroids, blocked by large masses |
| `proto8-mass` entity era | Every entity gets mass/density: `radius²/100 × density`; Earth 25→225; laser blocks above mass 25 |
| `proto8-splash50` | Rocket splash radius 50, damage 100 centre decaying to 25 at edge |
| `proto8-heal` era | Converter heal tuned 5 → 12/18 → final Mass 15 HP/s, Quantum 22 HP/s; no base heal |
| `proto8-laserfx` / `proto8-rocketfx` / `proto8-satfx` | Laser pierce/block endpoint FX; rocket explosion rings + burst; satellite launch burst, scale-in, beacon, muzzle flash |
| `proto8-geo20` | Geothermal output reaches 0 at 20% HP, not 0% |
| `proto8-shield20` → `proto8-shield4` | Massive asteroid density 1.0; blue-core/cyan-glow thin laser; shield blocks 25%, upkeep 4 minerals/s |
| `proto8-thinlaser` | Laser thinned to vanilla-like 6px glow / 2.5px core / 1px centre |
| `proto8-costs` | Production costs: Satellite 40m+10g, Mining Drone 30m, Fighter Drone 45m, Rocket 30m; Laser 1 gas/s; drones implemented (were dead tech); bot shield upkeep parity |
| `proto8-rocketgas` | Rocket +15 gas, capacity spike 1000 → 600mAs; shield hysteresis off at 0 minerals, recharge at 20 (extractor income cannot flicker it) |
| `proto8-fuelcap` | Fuel capacity 30 min at 5 slots → 60 min at 15 slots (+3 min/slot), player and bots |

### Proto8 foundation builds, 2026-12-25 → 2026-12-26 early

| Area | Change |
|---|---|
| Projectile bodies | Damage/knockback/FX only when the projectile body actually hits the surface; no pre-launch estimation |
| Manual turrets | Player guns manual; every in-arc turret fires; no auto-shoot |
| Collision | Planet/asteroid swept collision, impulse, restitution, crash flash/explosion, worker same-time substeps |
| Momentum | Gravity accumulation with inertia, recoil opposite exact shot, smooth knockback |
| Rocket spike | Rocket launch needs Battery + stored charge spike (later 600mAs + 30m + 15g) |
| Battery | Capacity 5000mAs per Battery (OVERRIDE, vanilla 1500) |
| Dead state | Dead player economy/guns/thrust frozen; leaderboard excludes dead; 8 bots |
| Earth flicker | Own-Earth missing/flicker root-caused and fixed; user-confirmed fixed 2026-12-26 |
| Respawn | Slots `5+round((death-5)/3)`, retained mass formula, unlocks at death 10/13 slots |
| Upgrades | Upgrade job costs 4.5× minerals / 1.5× gas, converts all placed; building upgraded tier costs base price |

## Proto7 — collector balance

- Collector profitable only in the unstable near-sun zone; exponential falloff.
- Fuel drain/capacity scale with planet mass (30:00 endurance at every size;
  superseded in proto8 by 30→60 min capacity by slots).
- Massive asteroid art locked to body rotation.

## Proto6 — gravity, turrets, impact, inertia

- Turret barrels rotate to aim with a firing arc from the slot normal; bullets
  spawn at muzzle; outside arc = no fire.
- Bullet surface impact with mass-scaled momentum and recoil.
- Thruster spool and mass inertia.

## Proto5 — balance, gravity, bots

- Bot battle AI: fight/truce/flee by strength, turret arc, aim lead.
- Massive asteroids with HP, large drops, weapon bonus damage.
- Upgrade job cost experiments (later settled at 4.5×/1.5× in proto8).

## Proto4 — research zones and safe respawn

- Sun radius 525 hidden outside field of view; trajectory visible outside FOV.
- Research/build cards with divided icon/text zones, icon dominant.
- Safe respawn lanes with tangential circular velocity.

## Proto1–3 — first remake, multiplayer, audits

- Original `client.exe` received 2026-12-25; runs on Muse VM Wine/Xvfb.
- Decompilation passes extracted gravity, spawn, building/research tables,
  converter rates, camera zoom, drop totals (about 88% of target constants).
- First browser remake: gravity/orbit/trajectory/fog/build/research/slots/
  timers/physics/recoil in m28 flat-polygon style.
- Cloudflare Pages website + Worker rooms API; later Durable Object WebSockets
  with hibernation, identity/session restore, server bots and score.
- Gemini audit rounds: connection/auth/validator/SQLite/logs, identity races,
  termination, protocol incompatibility handling, deploy workflow.
- Single-source rule established 2026-12-25 after website/Muse fork defects:
  GitHub repo is the only codebase; website is the benchmark; Muse artifact is
  an iframe wrapper.

## Next: Beta 1 (preparation, not implemented)

- Arena: full 8-planet solar system, Earth orbit reserved for spawns,
  Uranus/Neptune genuinely far, fuel navigation, satellite/observatory planet
  discovery.
- Solar Conquest: two solar systems, two teams, capture the opponent system;
  defenders force attackers into their own star.
- Protocol bump to 9 when Beta 1 ships.

Design: [`docs/BETA1_DESIGN.md`](docs/BETA1_DESIGN.md).

## Appendix: full commit history

Every commit in the repository, oldest first. Commit subjects are the raw
working log; the milestone sections above are the readable history.

| Commit | Date | Subject |
|---|---|---|
| `f58fbc6` | 2026-12-25 21:02 HKT | Initial commit |
| `2f5ef7e` | 2026-12-25 21:02 HKT | planetar.io replica: single source (client + worker, Gemini fixes) |
| `12c13cb` | 2026-12-25 21:16 HKT | planetar.io-remake: Gemini box-model patch, centred words, Muse visuals |
| `9e52f3e` | 2026-12-25 21:17 HKT | planetar.io-remake: compact demolish/upgrade, no distorted layout |
| `a67104d` | 2026-12-25 21:17 HKT | planetar.io-remake: vanilla upgrade panel, drag demolish refund quarter |
| `94c2c4c` | 2026-12-25 21:18 HKT | planetar.io-remake: upgrade types only, not per-slot |
| `508e039` | 2026-12-25 21:18 HKT | planetar.io-remake: vanilla extractor drill, choose-upgrade panel |
| `e40f99a` | 2026-12-25 21:18 HKT | planetar.io-remake: research lab iron mesh dome, turbine kept |
| `c804d3b` | 2026-12-25 21:20 HKT | m28 extractor, thruster 92x42 specificity, green planet segmented rim, smaller asteroids |
| `b32ed56` | 2026-12-25 21:24 HKT | unify pass: category-colour cards, segmented earth rim, feathered belt, uniform spacing, unclipped selection stroke |
| `3a55647` | 2026-12-25 21:26 HKT | room UI: show create join copy share link URL persist |
| `87d39c1` | 2026-12-25 21:28 HKT | simple polygonish m28 building sprites, longer trajectory dashes |
| `2e3ea04` | 2026-12-25 21:29 HKT | gap between category and build cards for selection outline |
| `c18ff15` | 2026-12-25 21:31 HKT | fix black world duplicate poly, m28 shade strokes, stable asteroid rotation |
| `e360ab2` | 2026-12-25 21:38 HKT | symmetrical smooth m28 buildings, vanilla trajectory dashes, circular fog, main menu modes arena/solo/room, layout safe area |
| `f46889a` | 2026-12-25 21:39 HKT | UI stroke audit: thick menu/category buttons, no near-black borders |
| `6458ff2` | 2026-12-25 21:40 HKT | building animations, research tree orthogonal reroute, UI scaling, sticky tabs |
| `90f35e5` | 2026-12-25 21:42 HKT | upgrade sprite fit, m28 stroke gain 0.81 measured, build panel transparent |
| `c27ad52` | 2026-12-25 21:46 HKT | grey polygon m28 buildings: hollow lab frame, refined extractor drill, observed converter ring and condenser wedge |
| `7399cee` | 2026-12-25 21:48 HKT | background tab heartbeat: worker timer sim+sync hidden, server extrapolation |
| `734dfbb` | 2026-12-25 21:50 HKT | reload rejoin restore: persistent playerId per room, session replace, server-authoritative state and host bots |
| `075f3ee` | 2026-12-25 21:54 HKT | simple vanilla polygon buildings: ball turret, pole+3 blade turbine, hollow lab, extractor holding strand |
| `6009017` | 2026-12-25 21:56 HKT | tab identity: reload restores same player, new tab distinct Commander 2 no takeover |
| `45762fd` | 2026-12-25 21:57 HKT | vanilla flat polygon redesign b1-b20 and square sharp UI corners |
| `2ee1b7c` | 2026-12-25 22:01 HKT | sprite fixes: extractor strand, turret barrels, laser housing, curved magnet, battery tank |
| `7cba280` | 2026-12-25 22:03 HKT | solar navy grid double-foot; collector strand ball + animated orange beam to sun |
| `063beaa` | 2026-12-25 14:05 HKT | sprites: rocket red triangle head, ultra extractor metal stand wider drill, turbine 4/5 blades |
| `d740155` | 2026-12-25 14:10 HKT | sprite fix4: turret dark base visible, battery dynamic, satellite navy panels, solar full base, collector trapezoid, magnet thick strand, thruster orange, turbine leaf blades |
| `eeabfde` | 2026-12-25 14:11 HKT | sprite fix5: magnet rounded longer heads, turbine big leaf same colour thin stand, turret base continuous ball |
| `8f46a43` | 2026-12-25 14:13 HKT | sprite fix6: turbine leaves vanilla proportion, turret ball+barrel only same colour |
| `cfb9f97` | 2026-12-25 14:15 HKT | sprite fix7: quantum purple lightning, magnet heads cover corners, shorter turret barrels |
| `5d520e5` | 2026-12-25 14:17 HKT | sprite fix8: balanced turbine leaves, magnet heads cover legs, shorter turret barrels |
| `747b833` | 2026-12-25 14:19 HKT | sprite fix9: turret barrel roots deep into ball, continuous |
| `8c3e38b` | 2026-12-25 14:22 HKT | rounded buttons/bars, empty-slot frame only, grounded buildings |
| `5454847` | 2026-12-25 14:26 HKT | sprite fix10: turret dark base restored, vibrant converter lightning, even lab grid |
| `66a528f` | 2026-12-25 14:29 HKT | multiplayer sync authoritative: server names/bots/score, idle extrapolation, resilient sync |
| `3e6652f` | 2026-12-25 14:32 HKT | connection audit fixes: name escape/sanitize, damage clamp, leave beacon, realtime board |
| `a67d6f5` | 2026-12-25 14:36 HKT | scale audit: earth R50 grows with mass, buildings under earth, cannon junction stroke |
| `a5afd66` | 2026-12-25 14:39 HKT | boundary strokes: converter ring/base, turret barrel/ball/base, quantum purple aura match |
| `3e0845c` | 2026-12-25 14:45 HKT | gemini phase1: auth token, validator, logs, sqlite, clean join, turret redraw |
| `b8775a8` | 2026-12-25 14:50 HKT | turret/converter fix: shorter barrels, continuous ball stroke, laser emitter restored, converter ring/base boundary |
| `58cc8bf` | 2026-12-25 14:53 HKT | turbine/turret/converter fix2: symmetrical teardrop blades, ball stroke matches barrel shade, converter base overlaps ring |
| `d10b68e` | 2026-12-25 14:59 HKT | connection termination: no stale name suffix, converter ring above base uniform grey stroke |
| `73ec960` | 2026-12-25 15:03 HKT | gemini audit2 + websocket hibernation: solo be fix, alarm cache, claim race, no hijack, reset gate, bot smoothing |
| `0d1ecc9` | 2026-12-25 15:08 HKT | audit3 phase1b + leaf turbines, satellite station/logic, observatory sway/vision |
| `d9eea24` | 2026-12-25 15:11 HKT | phase1b audit3 gaps: proto426 banner halt auth-window wakeAge watermark joinedAt ranges deploy workflow |
| `afadac7` | 2026-12-25 15:13 HKT | strip ?room from address bar so refresh after room lands on menu |
| `e2bdb33` | 2026-12-25 15:17 HKT | connect timeouts anti-infinite-connecting + big sun/map scale |
| `ea9cd4a` | 2026-12-25 15:21 HKT | audit4 part1: SESSION_ID P0 + identity/idle/termination diff |
| `0d0cb11` | 2026-12-25 15:21 HKT | slot select/recycle, leaderboard stroke, research cards, upgrade arrow/reason/path |
| `f811978` | 2026-12-25 15:22 HKT | Merge branch 'audit4-part1' |
| `eee994f` | 2026-12-25 15:25 HKT | vanilla upgrade choosing, research no descriptions all visible, turbine L2 angle, two-line build names |
| `09552cb` | 2026-12-25 15:30 HKT | converter base grounding, compact upgrade, leaderboard full name, drag move/swap |
| `7919f9d` | 2026-12-25 15:34 HKT | upgrade icon costs, left scroll, super gate, energy %, drill animation, red insufficient costs |
| `e12c59d` | 2026-12-25 15:41 HKT | trajectory decompile form ejection/sun death, thruster panel contained light red, no text selection, drone icons |
| `9b88cdd` | 2026-12-25 15:45 HKT | earth flicker fix (no own-planet alpha interp, centred camera, drag DOM once), thruster short flat two-layer trapezoid outward proportional flame |
| `742d100` | 2026-12-25 15:48 HKT | upgrade card layout: icon up, consistent 10px two-line titles, centred positioning |
| `c9c0ab1` | 2026-12-25 15:51 HKT | converter bar text centred, upgrade timer inside panel, arrow blue fill progress |
| `1a413e3` | 2026-12-25 15:54 HKT | quantum choose card icon/costs, no building health (vanilla), cancel research no refund, thruster panel button colour |
| `fb07cdb` | 2026-12-25 15:57 HKT | stronger thrust, nonblocking update pill, idle tab stays in arena |
| `45cf5e3` | 2026-12-25 16:00 HKT | card harmony natural text, earth flicker interp+device-pixel camera, thruster panel reset, far-sun parity |
| `bf4dc14` | 2026-12-25 16:03 HKT | bot name variety, upgrade msg inside panel, cache-bust reload banner, un-swallow death check |
| `1e280f4` | 2026-12-25 16:16 HKT | flicker root fixes, collision physics, one-cycle trajectory, sun 2.5x, death screen |
| `cd13ba0` | 2026-12-25 16:19 HKT | spawn annulus lanes with separation scoring |
| `1df7122` | 2026-12-25 16:21 HKT | gemini audit: bot tech break, extrapolated death, idle eviction, proto3, CI gate |
| `a91ddfd` | 2026-12-25 16:22 HKT | own-body blank guards, simplify extractor and drones |
| `6b927d0` | 2026-12-26 00:26 HKT | rrot hit testing and 1024 planet texture |
| `fbf178d` | 2026-12-25 16:32 HKT | perf: chunked trajectory strokes, revert planet1024, trim atlas |
| `0aa7331` | 2026-12-25 16:40 HKT | direct vector planet disc, no offscreen drawImage |
| `5f6833c` | 2026-12-25 16:43 HKT | isolate extractor effects, no globalAlpha, disc state reset |
| `0026ba4` | 2026-12-25 16:46 HKT | card icon/text zones centred |
| `1aea0c8` | 2026-12-25 16:49 HKT | persist upgrade job server-side across refresh |
| `dce2f0f` | 2026-12-25 16:54 HKT | sun525 gravity profile, fog/trajectory split, asteroid momentum, respawn guard |
| `fb3fce3` | 2026-12-25 16:56 HKT | research card icon/text zones |
| `28acb87` | 2026-12-25 17:12 HKT | balance upgrades gravity massive asteroids bot battle respawn slots12 |
| `879df69` | 2026-12-25 17:18 HKT | turret aim arc muzzle bullet collision massive facets |
| `b8b669a` | 2026-12-25 17:20 HKT | impact fx surface normal shield ripple projectile momentum |
| `3ba7892` | 2026-12-25 17:22 HKT | thruster spool inertia mass-scaled momentum collision |
| `b89e94b` | 2026-12-25 17:22 HKT | collector falloff hard cutoff 2200 beam range bot use |
| `6ab8245` | 2026-12-25 17:23 HKT | gravity buff proto6 thrust collector rebalance |
| `6cec042` | 2026-12-26 01:25 HKT | collector balance unstable zone mass fuel proto7 |
| `f4a567c` | 2026-12-26 01:27 HKT | massive asteroid art locked to body rotation |
| `296e3a9` | 2026-12-25 17:32 HKT | PREPARE bullet hitboxes impact anchor momentum nerf (deploy freeze) |
| `a91eafd` | 2026-12-25 17:38 HKT | PREPARE planet contact separation, converter aura centre, upgrade-job-only cost, single turret aim owner (deploy freeze) |
| `7192327` | 2026-12-25 17:38 HKT | PREPARE thruster burns gas instead of minerals (deploy freeze) |
| `6d3baeb` | 2026-12-25 17:43 HKT | PREPARE steeper exponential gravity loosened collector fuel (deploy freeze) |
| `8403ade` | 2026-12-25 17:46 HKT | PREPARE death screen icon rows, nerfed respawn retention (deploy freeze) |
| `3baaee3` | 2026-12-25 17:46 HKT | PREPARE fixed respawn mass-threshold tech unlocks (deploy freeze) |
| `d9ec3fa` | 2026-12-25 17:47 HKT | PREPARE max slots 15 respawn slot formula (deploy freeze) |
| `980f471` | 2026-12-25 17:49 HKT | PREPARE respawn unlock slots 10/13 death15 respawn9 (deploy freeze) |
| `f7795ba` | 2026-12-26 01:50 HKT | proto8 held batch deploy |
| `5d5b4d4` | 2026-12-26 01:51 HKT | leaderboard refresh on death |
| `f99016c` | 2026-12-25 17:54 HKT | upgrade panel proportional scaling left text zone |
| `c396be5` | 2026-12-26 01:54 HKT | panel scale proto8 |
| `d026a75` | 2026-12-25 17:56 HKT | bot retarget hittable, impact FX same frame, upgrade costs 4.5x/1.5x |
| `466208b` | 2026-12-26 01:56 HKT | retarget impact upgrade costs proto8 |
| `797a41b` | 2026-12-25 17:59 HKT | bot AI gun thruster collect upgrade tech |
| `578f7d1` | 2026-12-26 01:59 HKT | proto8 final bot brain docs |
| `655af74` | 2026-12-25 18:02 HKT | PREPARE massive asteroid art stable seed no bubbling (held) |
| `c0665db` | 2026-12-25 18:03 HKT | PREPARE revert left upgrade boxes 80 square text centred (held) |
| `27dc591` | 2026-12-26 02:03 HKT | proto8 asteroid box |
| `23b019e` | 2026-12-25 18:05 HKT | unified card scaling system |
| `32996dd` | 2026-12-25 18:05 HKT | white highlight selected build card |
| `4f735a3` | 2026-12-26 02:05 HKT | proto8 cards highlight |
| `39e58aa` | 2026-12-25 18:07 HKT | fix left upgrade card square proportional border |
| `7b36e19` | 2026-12-26 02:07 HKT | proto8 cards2 square stroke |
| `bd27cb5` | 2026-12-25 18:13 HKT | hide recycle overlay while panel open |
| `6b77dc9` | 2026-12-26 02:13 HKT | proto8 overlay |
| `65b2874` | 2026-12-25 18:15 HKT | square build cards thin selected ring |
| `e83694b` | 2026-12-26 02:15 HKT | proto8 square |
| `6c92acf` | 2026-12-25 18:18 HKT | collector close-only strong beam scales gain |
| `deb145c` | 2026-12-26 02:18 HKT | proto8 collector |
| `dd4726a` | 2026-12-25 18:20 HKT | redesign geo shield observatory bot sun leash phantom recoil |
| `b87ed61` | 2026-12-26 02:20 HKT | proto8 redesign bot sun |
| `82a77a7` | 2026-12-25 18:22 HKT | concise wider death screen |
| `cde36fe` | 2026-12-26 02:22 HKT | proto8 death concise |
| `991b67e` | 2026-12-25 18:24 HKT | collector balance 1 slow 2 close 3 regain earth death icons |
| `edf7d92` | 2026-12-25 18:24 HKT | collector practical start 2 balance less close |
| `f867c15` | 2026-12-26 02:24 HKT | proto8 collector2 |
| `ed9b118` | 2026-12-25 18:32 HKT | fix selection panel gating initial state |
| `e5bbd66` | 2026-12-26 02:32 HKT | proto8 selection |
| `7bb94da` | 2026-12-25 18:37 HKT | fix collector beam eff swallowed by comment killing planet draw |
| `ce004a3` | 2026-12-26 02:38 HKT | proto8 collectorbug |
| `3b36c16` | 2026-12-25 18:40 HKT | buff collector gain ~2x close, steeper falloff |
| `80b158a` | 2026-12-25 18:40 HKT | sun true circle radius525 clipped vision |
| `9ae690a` | 2026-12-26 02:40 HKT | proto8 suncollector |
| `3cc17e8` | 2026-12-25 18:42 HKT | close gravity drag collector balance |
| `f36bc9f` | 2026-12-25 18:42 HKT | capacity battery icon hud spacing |
| `f50eddf` | 2026-12-25 18:43 HKT | sun surface touch death exact radius |
| `24c0956` | 2026-12-26 02:43 HKT | proto8 balance |
| `b39df2a` | 2026-12-25 18:45 HKT | steeper exponential gravity collector buff |
| `e3e7eb3` | 2026-12-26 02:46 HKT | proto8 exp |
| `77fed15` | 2026-12-25 18:49 HKT | buff magnet range pull |
| `cfe046f` | 2026-12-26 02:49 HKT | proto8 magnet |
| `3a68717` | 2026-12-25 18:51 HKT | increase free mineral gas spawnrate maintain counts |
| `6fab230` | 2026-12-26 02:51 HKT | proto8 spawn |
| `6acff06` | 2026-12-25 18:55 HKT | loosen collector wider safer range |
| `f7cb22d` | 2026-12-26 02:55 HKT | proto8 collector3 |
| `732aa97` | 2026-12-25 19:00 HKT | slight collector buff +18% |
| `8c1c892` | 2026-12-26 03:00 HKT | proto8 collector4 |
| `1d6c4b9` | 2026-12-25 19:01 HKT | capacity icon segmented equal resource spacing |
| `8cadc8d` | 2026-12-25 19:02 HKT | surface-only bullet hits, delayed bot projectile arrival, smooth knockback |
| `99af74a` | 2026-12-26 03:02 HKT | proto8 knockback |
| `49cbc4c` | 2026-12-25 19:05 HKT | bot self-recoil exact arc gate, no phantom |
| `a11cefd` | 2026-12-26 03:05 HKT | proto8 recoil |
| `daaebf9` | 2026-12-25 19:11 HKT | slight gravity nerf collector buff |
| `5f8c86e` | 2026-12-25 19:11 HKT | massive asteroids substantially larger |
| `d4058b9` | 2026-12-26 03:11 HKT | proto8 smooth |
| `bf7ae51` | 2026-12-25 19:13 HKT | respawn unlocks buff mass gas thruster collector |
| `6349872` | 2026-12-26 03:13 HKT | proto8 respawn |
| `6c08160` | 2026-12-25 19:15 HKT | momentum inertia slower accumulation g unchanged |
| `29311e6` | 2026-12-26 03:15 HKT | proto8 inertia |
| `fbfecc7` | 2026-12-25 19:17 HKT | trajectory ghost-continue through sun, contrast over disc |
| `52a525e` | 2026-12-26 03:18 HKT | proto8 traj |
| `8646a54` | 2026-12-25 19:19 HKT | escape favored gravity inertia thruster full |
| `2001b8e` | 2026-12-26 03:19 HKT | proto8 escape |
| `100e63c` | 2026-12-25 19:24 HKT | arc target drop, exact barrel recoil, thruster facing, idle sway, proportional shake |
| `c7aa41c` | 2026-12-26 03:24 HKT | proto8 arc |
| `b742c74` | 2026-12-25 19:25 HKT | geothermal health scaling, heal audit keep 6 |
| `8664427` | 2026-12-26 03:25 HKT | proto8 geo |
| `d48db06` | 2026-12-25 19:26 HKT | battery capacity 5000 |
| `87432b2` | 2026-12-26 03:26 HKT | proto8 battery |
| `cc275bc` | 2026-12-25 19:27 HKT | capacity icon same as battery sprite |
| `4aff867` | 2026-12-26 03:27 HKT | proto8 capicon |
| `8a40f94` | 2026-12-25 19:32 HKT | rocket battery spike charge |
| `fe7f861` | 2026-12-26 03:32 HKT | proto8 rocket |
| `33096c4` | 2026-12-25 19:36 HKT | planet collision swept deep entry-side, worker same-time substeps |
| `d371139` | 2026-12-25 19:37 HKT | upgrade right panel thicker proportional strokes |
| `a748206` | 2026-12-26 03:37 HKT | proto8 collide |
| `9598962` | 2026-12-25 19:39 HKT | planet bump softened sqrt mass dv cap smooth sunward, worker bot integration restored |
| `38e2d42` | 2026-12-25 19:40 HKT | bot twitch snapshot preserve render state nav slew hysteresis |
| `36e6552` | 2026-12-25 19:40 HKT | far damage smoothstep ramp per-frame hp bar |
| `c850532` | 2026-12-25 19:41 HKT | buildings no hitbox/hp audit, remove vestigial bldHp |
| `cc53323` | 2026-12-26 03:41 HKT | proto8 stable |
| `c526f92` | 2026-12-25 19:46 HKT | collision actually runs: un-swallow client loop/worker null-return/asteroid friction, crash explode + white flash, impulse cancels closing |
| `18b2b45` | 2026-12-26 03:46 HKT | proto8 crash |
| `6c1e563` | 2026-12-25 19:53 HKT | projectile bodies actual-hit damage, manual dual turrets, bot hp authority, white flash |
| `44f8851` | 2026-12-26 03:53 HKT | proto8 bullet |
| `fb7b229` | 2026-12-25 19:59 HKT | hp0 death heal-resurrect fix, snapshot shot queue enemy projectile bodies tracer |
| `f8c2216` | 2026-12-26 03:59 HKT | proto8 hp0 |
| `d7542f8` | 2026-12-25 20:01 HKT | dead stop economy phys fuel leaderboard |
| `dd353ce` | 2026-12-25 20:02 HKT | 8 bots arena and solo |
| `8ad2a4b` | 2026-12-26 04:02 HKT | proto8 bots8 |
| `401bc97` | 2026-12-26 12:31 HKT | proto8 emergency thruster overdrive collector1750 |
| `22940e9` | 2026-12-26 12:34 HKT | proto8 bot name suffix |
| `8cec3d7` | 2026-12-26 12:38 HKT | proto8 turret muzzle actual slot position |
| `eee9250` | 2026-12-26 12:44 HKT | proto8 fog cull bullets rockets laser effects, trajectory close gap |
| `12871ca` | 2026-12-26 12:50 HKT | proto8 bullet world size zoom scaling |
| `e4e2481` | 2026-12-26 12:50 HKT | proto8 trajectory full closure no chord kink |
| `0208c88` | 2026-12-26 12:52 HKT | proto8 vanilla mass scale spawn 15626 converter 320 |
| `7fd4fc2` | 2026-12-26 13:07 HKT | proto8 thruster earth spin smooth slow |
| `31020b7` | 2026-12-26 13:15 HKT | proto8 bullets from calculated barrel mouths twin alternate |
| `4b3af63` | 2026-12-26 13:20 HKT | proto8 barrel facing calculated mouth to clicked target |
| `b660404` | 2026-12-26 13:22 HKT | proto8 peaceful sun bots and global collector buff v2 |
| `73a1cd9` | 2026-12-26 13:25 HKT | proto8 energy HUD rounded integer |
| `a4ffb59` | 2026-12-26 13:27 HKT | proto8 capacity HUD shorter no label |
| `e5f2282` | 2026-12-26 13:30 HKT | proto8 muzzle flash traces barrel mouth sun crash fx others |
| `a83c936` | 2026-12-26 13:32 HKT | proto8 hp predicted ceiling no flicker collector buff2 |
| `4eda112` | 2026-12-26 13:33 HKT | proto8 geothermal slot21 sanitizer fix hp ceiling harden |
| `10fc99f` | 2026-12-26 13:38 HKT | proto8 collector buff3 rate over range thruster info one line |
| `dd403f5` | 2026-12-26 13:41 HKT | proto8 bot kill rate buckets legit dps death fx |
| `a3fa417` | 2026-12-26 13:43 HKT | proto8 player hp 1500 bots 1000 |
| `36dfd80` | 2026-12-26 13:45 HKT | proto8 barrel sway from last in-arc angle |
| `8f61f51` | 2026-12-26 13:46 HKT | proto8 hp cap 1000 consistent weapon damage nerf sway |
| `b00ecc7` | 2026-12-26 13:47 HKT | proto8 emergency spike drain 125 per thruster |
| `3f64c1a` | 2026-12-26 13:48 HKT | proto8 respawn direct no reload dead restore guard |
| `4d65c60` | 2026-12-26 13:49 HKT | proto8 weapon nerf2 machine separate multi attacker |
| `db9e0c3` | 2026-12-26 13:51 HKT | proto8 bot player same damage machine 10 laser continuous tick |
| `99cf6c2` | 2026-12-26 13:52 HKT | proto8 rocket damage 80 |
| `abcfa47` | 2026-12-26 13:53 HKT | proto8 rocket homing predictive owner avoid |
| `9478547` | 2026-12-26 13:57 HKT | proto8 equal weapons laser5 tick01 kinetic02 machine12 rate012 |
| `7b7355f` | 2026-12-26 13:58 HKT | proto8 bot per slot turrets equal player |
| `cbbbfa5` | 2026-12-26 14:00 HKT | proto8 rocket100 hp cap 1000 to 1250 by slots |
| `b9a3137` | 2026-12-26 14:01 HKT | proto8 laser pierces light asteroids blocked large |
| `3310e66` | 2026-12-26 14:02 HKT | proto8 entity mass laser block rocket splash decay |
| `d51919c` | 2026-12-26 14:04 HKT | proto8 asteroid mass same density scale planet |
| `db8e87f` | 2026-12-26 14:05 HKT | proto8 entity mass scale spawn earth 25 |
| `1b8b3c2` | 2026-12-26 14:05 HKT | proto8 massive asteroid radius cap spawn earth |
| `c279c06` | 2026-12-26 14:09 HKT | proto8 density mass laser block 25 splash 50 |
| `de10a80` | 2026-12-26 14:11 HKT | proto8 converter heal 12 quantum 18 asteroid density |
| `369c996` | 2026-12-26 14:12 HKT | proto8 massive asteroid density slightly above normal |
| `adfcf2a` | 2026-12-26 14:13 HKT | proto8 laser pierce block fx rocket explosion |
| `2bebe42` | 2026-12-26 14:14 HKT | proto8 satellite launch beacon muzzle animation |
| `851961d` | 2026-12-26 14:15 HKT | proto8 geothermal zero at 20 percent hp |
| `fc002ef` | 2026-12-26 14:20 HKT | proto8 asteroid density1 blue laser shield20 heal15-22 |
| `5626b8b` | 2026-12-26 14:21 HKT | proto8 shield block25 mineral upkeep |
| `fa55c32` | 2026-12-26 14:22 HKT | proto8 shield upkeep point2 mineral |
| `b8164c4` | 2026-12-26 14:22 HKT | proto8 shield upkeep 4 mineral per sec |
| `3ca7c16` | 2026-12-26 14:25 HKT | proto8 thinner laser vanilla |
| `5f1b7cb` | 2026-12-26 14:30 HKT | proto8 production costs drones laser gas shield parity |
| `25bf849` | 2026-12-26 14:36 HKT | proto8 rocket gas lower spike shield hysteresis |
| `061b783` | 2026-12-26 14:39 HKT | proto8 fuel capacity 30 to 60 minutes by slots |

## 2026-12-26 beta1-sandbox1
- Sandbox mode (password-gated, local): 20 bots, player+bots max mass/15 slots, all 19 researches unlocked, 99,999 minerals/gas, all planets discovered.
- Achievements (8) + play records (games/deaths/best score/longest survival) in localStorage; Records button in lobby.
- How to play help panel in lobby explaining buildings/research/mechanics.
- Satellite launch: emerges from launcher gate, close spin-orbit, leaves on tangent at non-overlapping angle; satellites persist server-side across refresh.
- Fix: star-hash inline comment swallowed trajCache/boardCd/effects/addBurst (Connecting bug); syntax check now mandatory per deploy.

## 2026-12-26 beta1-scale3 (help/drones/scale)
- Lobby 4 equal-width rows: Play / Singleplayer+Room / Sandbox / How to play+Records.
- Help/Records popup: sidebar sections Basics/Buildings/Research/Combat/Exploration/Records, tables with building/research icons, Close pinned bottom red.
- Factory icons show real hexagon drone; fighter drones planets-only, mining drones red bullets (no beam), damped homing movement, slower orbits; satellite spin-orbit 0.45 rad/s.
- Build cards 4 per row, cost top / energy above name, no icon overlap. Trajectory dash scales at zoom-out, red only on sun crash.
- Sandbox planet draw fixed (sandbox mode was excluded from planet rendering); belt canvas square clipping fixed.
- World scale: Sun r1400; Mercury 2800/r260, Venus 4000/r340, Earth spawn 5600-7200, Mars 9000/r300, belt 11000 w1600, Jupiter 15000/r900, Saturn 22000/r800, Uranus 30000/r620, Neptune 40000/r600, boundary 50000.
