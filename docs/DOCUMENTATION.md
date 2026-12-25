# planetar.io-remake — Detailed Documentation & Version History

**Project name (user-directed 2026-12-25 21:02 HKT):** planetar.io-remake
**GitHub repository:** https://github.com/LunaticDes28/planetar-io-replica
(created 2026-12-25 ~21:01 HKT via browser; repo name still `planetar-io-replica`,
rename to `planetar.io-remake` is a pending user decision — do not rename silently,
it changes clone/remote URLs)
**Live website (sole runtime / visual / FPS benchmark):** https://planetar-io-replica.pages.dev/
**Multiplayer API:** https://planetar-api.tsaisteven1119.workers.dev
**Muse artifact:** `planetar-replica` ("planetar.io") — editor/preview only, NOT a
separate game fork and NOT a performance target (see FPS verdict).
**Local single-source checkout:** `~/workspace/planetar-website/`
(`index.html` client + `worker.js` Cloudflare Worker + `README.md`)
**Last verified live deployment:** `ed323131` (visual parity, byte-identical at deploy)
**Previous deployment:** `93fbb454` (Gemini fixes), `73003234`, `82d759e1`, `1d548169`

> Documentation discipline (same as PolyAI): every version row states what changed,
> what was verified, by whom, and what is NOT done. A builder claim is not a user
> confirmation. Simulator/headless numbers are not device numbers. Constants carry
> provenance labels: `VANILLA` (decompile / Wine VM verified), `OVERRIDE`
> (explicit user choice), `INFERENCE` (unconfirmed mapping), `UNVERIFIED` (guess).

---

## 1. Hard operating rules

1. **One codebase.** Every change goes into the GitHub repo → Cloudflare Pages
   deploy. Never maintain game logic only inside the Muse artifact. The
   Muse-vs-website fork is the root defect behind "assets different / something
   updated something not" (2026-12-25 20:57 HKT).
2. **Website is the benchmark.** Standalone Safari = runtime, visual and FPS truth.
   Muse iframe is capped/janky at 30 fps (device-proven); do not optimise the
   website renderer to chase Muse fps.
3. **Vanilla first.** Adjust from vanilla VM play + decompile; if inconsistent,
   follow vanilla. Improvements to unclear vanilla mechanics are allowed only
   when labelled non-vanilla. User rule: "only change when VM verifies"
   (2026-12-25 19:45 HKT), except explicit user overrides.
4. **Report blockers immediately** — never silently stall (user, 2026-12-25 21:00 HKT).
   Example failure: GitHub repo creation 403 via Muse GitHub App was not surfaced
   fast enough; browser route then created it in <1 min.
5. **Push each finished item immediately** for user verification; do not batch.
6. **Art:** m28 style — flat fill, darker stroke, simple geometry, code-drawn.
   No glossy/detailed sprites, no gradients/shadows on buttons, thick clear dark
   stroke. Buttons mostly squares except Thrusters (rectangle, greyed before
   unlock, **no lock icon**). No descriptions inside build cards (elongates them);
   cost outside above, energy outside below, name at card bottom, sprite centre.
   Popup messages with **no background overlay** (website style, user-approved).
   Mix the best of Muse and website visuals into the single source.
7. **Continuous development** — do not idle after a round; queue the next useful
   round. VM learning keeps running (VM itself costs no model tokens; agent
   screenshot checks do). Anti-VM-stall check every 5 min
   (`planetar-vm-anti-stall-5m`, added 2026-12-25 20:59 HKT), VM screenshot
   delivery every 1 min (`planetar-vm-ss-1m`), decompile progress every 10 min
   (`planetar-decompile-3m`, despite the name). Stop only when user says stop.

## 2. Architecture — GitHub → Cloudflare (single source)

```text
GitHub repo (single source of truth)
  index.html   game client (canvas, tables, labelled overrides)
  worker.js    Cloudflare Worker API: rooms, Durable Object ROOMS/Room
  README.md    single-source rule + deploy/verify steps
        │
        ├── Cloudflare Pages  planetar-io-replica.pages.dev   (production)
        ├── Cloudflare Worker planetar-api...workers.dev      (multiplayer API)
        └── Muse artifact     planetar-replica                (mirror/preview only)
```

- **Current state (2026-12-25 21:02 HKT):** repo created empty/public; local
  checkout commit `b5c5718` "planetar.io replica: single source (client + worker)";
  push + Cloudflare-from-repo deploy in progress, **not yet confirmed**. Until
  confirmed, website and Muse are still separate codebases — say so plainly.
- **Cloudflare Pages** project `planetar-io-replica` was direct-upload (no git
  source). Target: connect GitHub repo, production branch `main`, no build
  command, output `/`; or CI via `cloudflare/wrangler-action@v4`
  (do NOT use `cloudflare/pages-action` — deprecated/CVE-2026-11325 per Gemini brief).
- **Verify every deploy:** live `index.html` byte-identical (`cmp`/`sha256sum`)
  to repo file; report deployment ID + commit SHA. Disable Cloudflare HTML
  mutators (Email Obfuscation, Rocket Loader, auto analytics, Auto Minify) or
  byte-identity will break.
- **Multiplayer must stay working through unification:** room join, two same-name
  players (`realCount:2`, cap 12, separated spawns), worker clamps
  hp/slots/score/position/velocity. Current transport = 1 s client-state polling,
  client-authoritative (spoofable, damage events can drop). Target phase:
  Durable Object WebSockets (Hibernation API), server-authoritative `sim/core.js`,
  intents only from clients, monotonic event ring buffer with ACK, no tick writes
  to SQLite, tick loop only while sockets connected.
- **Target repo layout** (Gemini brief, not yet built): `data/defs.json` (VANILLA
  tables), `data/overrides.json` (OVERRIDE flags), `sim/core.js` (shared client+DO),
  `render/atlas.js` + `render/draw.js`, `client/main.js`, `worker/`,
  `build.mjs` → deterministic `dist/index.html` with `<meta name="build-sha">`,
  `.github/workflows/deploy.yml` with byte-identity verification.

## 3. FPS verdict (device proof, closed for website)

Device: MacBook Air M2, Safari, DPR 2.00, buffer 2940×1550.

| Time HKT | Target | FPS | rafGap | phys | draw | Verdict |
|---|---|---:|---:|---:|---:|---|
| 20:48 | Website, Low Power ON, iframe=false | 30 | 33.0ms | 0.03ms | 0.31ms | OS rAF cap, not frame cost |
| 20:51 | Website, Low Power ON, zoomed out | 28 | 34.0ms | 0.35ms | 0.49ms | same cap |
| 20:52 | Website, **Low Power OFF** | **57–60** | **16.0ms** | 0.08ms | 0.54ms | **60 fps user-confirmed** |
| 20:58 | Muse artifact, Low Power OFF, iframe=true | 30 | 33.3ms, hist 25–40:15/15 | 0.0ms | 0.3ms, total 0.3ms | iframe/vsync cap; feels far worse than website 30 |

Conclusion: game code costs <1 ms/frame. Website 30 was macOS Low Power Mode.
Muse 30 is an artifact/iframe runtime cap (probe readout 20:58 HKT: total 0.3ms,
"CPU callback within budget but display/iframe delivers 30fps"). One-shot probe
(p50/p95/max, interacted, iframe, canvas call counters shadow/grad/dash/img/text)
queued in Muse build; after one readout, stop chasing Muse fps.
Renderer rules kept regardless: locked DPR `min(devicePixelRatio,2)` (no adaptive
resize — caused Retina blur), cached trajectory + `lineCap:'butt'`, single-path
`evenodd` fog, 1024 belt canvas, FPS overlay toggleable (backquote/F9/`?debug`),
hidden by default.

## 4. Version history (2026-12-25, HKT)

| Time | Version / deploy | What changed | Verified |
|---|---|---|---|
| 17:02 | Original client received | `client.exe` 8.1MB PE32+ x86-64, SHA256 `1b9c149b…cf3c86`, SDL2/Skia; no PDB/bytecode. Runs only on Muse Linux VM Wine9.0+Xvfb (Mac GPTK/Wine/CrossOver OpenGL fail) | VM launch |
| 17:24 | Decompile report v1 | `~/workspace/tmp_m28/DECOMPILE_REPORT.md`; gravity/spawn/tables first pass | static analysis |
| ~18:xx | Muse replica built | gravity/orbit/trajectory/fog/build/research/slots/timers/physics/recoil, m28 flat art | builder |
| ~18:xx | Website + Worker | Cloudflare Pages + rooms API, 1s polling multiplayer cap 12 | HTTP 200, 2-POST room test |
| 19:20 | Website `1d548169` | vanilla empty spawn 130/25/0, locked hidden, sun70/planet35, orbit 850–1250, belt 1550, converter progress, battery 1500 | byte-identical; user: strokes/shade still bad |
| 19:53 | Muse fix-all | thick flat strokes, plain asteroids, locked hidden, research auto-height vanilla colours, exact demolish refund, asteroid chip/shatter, pickup, converter progress, overshoot+battery, website scale | builder numeric checks; user: scale/stretch + text shade wrong |
| 20:03 | Muse quick fix | canvas CSS/fullscreen click transform, trajectory behind planet, symmetric text shade, cost/energy outside card, lacking-resources popup, slots smaller | builder; zoom-out probe timed out |
| 20:12 | Muse energy/battery | production/use per second, Capacity mAs model (see overrides) | numeric check 200s cover |
| 20:20 | Muse blur/DPR | native DPR ≤2 exact ratio, sprite mips, fog/belt optimise, step-down floor 1.5× | headless 7→12–21fps; user still 30fps |
| 20:26 | Website `73003234` | sync attempt | later Gemini audit: tables/visuals still stale |
| 20:29 | VM bot life | survived fuel 29:57→16:55 (~13min), 2372 min / 564 gas / ⚡20; build order measured (§7) | screenshots live_293–361 |
| 20:35 | Muse prices/upgrades | turbine 40→25, extractor +2.8/s, upgrades replace-all + card swap, ultra hidden, Capacity 4th HUD, accurate scale all zooms, pan + zoom-focus | builder; Capacity/upgrades source-only |
| 20:38 | Decompile pass 2 | mu/spawn/collision/building/research/production constants exact (§6) | report updated |
| 20:39 | Muse frame-gate/rim | removed <15ms frame-skip gate, segmented Earth rim, slot caps 9/12 | builder; user still Muse 30fps |
| 20:41 | Gemini audit packet | `PLANETAR_GEMINI_AUDIT_PACKET_20261225.md` 52,631B, code inline | delivered |
| 20:48 | Website `93fbb454` | Gemini fixes: overlay, locked DPR, cached traj, evenodd fog, 1024 belt, all 20 buildings/16 prereqs, rates, yellow Upgrades choose-slot UI, grey Thrusters, Capacity HUD, eff=0 guard, bot/turret/slot/damage fixes, worker clamps | byte-identical, room test; no browser playtest by builder |
| 20:50 | — | **Website 60 fps user-confirmed** (Low Power off) | user device |
| 20:51 | — | User: Muse code on GitHub, Cloudflare same code; Muse still janky 30 | direction |
| 20:52 | Gemini follow-up packet | `PLANETAR_GEMINI_FOLLOWUP_20261225.md` 7,448B | delivered |
| 20:53 | Decompile pass 3 | dt ms, fuel 1/18s, solar exact, research durations, converter rates (§6) | report ~72% of target constants |
| 20:54 | Website `ed323131` | visual parity: vanilla title/planet-list/fuel-HP bars kept+restyled, Menu removed (M key), fog 0.42 alpha, flat belt no outline, Earth rim no dark ring, 92×92 Build/Research, overlay hidden default | byte-identical; user: popup better, looks better |
| 20:55–58 | Muse build running | remove thruster lock, square buttons except thruster, no card descriptions, popup no overlay, Gemini probe + 3 bug fixes | pending builder |
| 20:59 | Anti-stall cron | VM anti-stall every 5 min added | scheduler |
| 21:01 | GitHub repo created | `LunaticDes28/planetar-io-replica` public empty via browser (App API 403) | browser report |
| 21:02 | Naming + docs | project called **planetar.io-remake**; this documentation | this file |

Pending at doc time (not done, do not claim): repo push confirmed, Cloudflare
deploying same repo code byte-identical, Muse mirroring repo, Gemini 3 website
bug fixes (`researchEndAt` eff formula, fog `Math.PI*2`, drop `desynchronized`),
category buttons square (98×76 → square), asset/sprite parity Muse↔website.

## 5. Roadmap (cumulative ETA = time from now until that row finishes, incl. dependencies)

| # | Item | % | Cumulative ETA* | Depends on |
|---|---|---:|---|---|
| 1 | Push repo + Cloudflare same-code deploy, multiplayer verified | 60% | ~20m | repo created ✓ |
| 2 | Gemini 3 bug fixes + square categories on website | 20% | ~25m | 1 (one writer) |
| 3 | Muse mirrors repo / probe readout, stop Muse fps chase | 40% | ~30m | 1 |
| 4 | Sprite/asset parity (best Muse+website merged, atlas) | 45% | ~60m | 1–3 |
| 5 | World scale decision: vanilla 13000–28000/belt5000 vs compressed override; flip belt inward if compressed | 30% | ~90m | decompile dt ✓, user decision |
| 6 | Bot economy: dynamic turbine budget + surplus spender, vanilla opener | 35% | ~2h | 5 |
| 7 | Remaining constants: Collector, thruster burn, converter slot formula, magnet, demolish %, upgrades selected state, turret fire, pan/zoom | 72% decompile | ~2h | VM + decompile lanes |
| 8 | Multiplayer WebSockets + server authority (DO) | 10% | ~4h | 1, sim/core split |
| 9 | Late game: satellites/rockets/drones/shields/collector fuel loop playable | 25% | ongoing | 5–8 |

*ETAs are estimates from 2026-12-25 21:02 HKT, not measurements. Development is
continuous ("we will keep developing this"); ETA = current phase, not whole game.
Progress panels, when shown: four separate panels — General / Learn+Bots /
Update / Decompile — static HTML bars, sub-bars + ETA + description.

## 6. Constants provenance

### VANILLA (decompile exact unless noted)
- Gravity `mu=800` (units/ms² form; sim dt is **milliseconds**, nominal frame
  16.6667ms; velocity units/ms; at r=20000 v=0.2/ms=200/s, period ≈10.5min).
  Circular v `sqrt(800/r)`. Trajectory step dt=40, stop dist≤2000 or dist²>1.6e9.
- Spawn: radius 13000–28000, minerals 125, gas 25, fuel 100.0, tangential v,
  5 empty slots, no buildings. GasBelt radius **5000** (inside spawn ring).
- Fuel: drain `dt_sec/18`; 1 fuel = 18s; spawn 100 = 30:00. Dist>30000: 100 HP/s.
- Collision: elastic impulse mass=radius²·density; damage
  `clamp(relSpeed,0.05,1.0)×300×field`.
- Buildings (cost min/gas, power use; negative=generation): Extractor 50, +30,
  −3.0 min/s nominal (VM +2.8 over passive ~1/s = 3.8/s total); Ultra Extractor
  50/150, +90, −7.5/s; Gas Condenser 75, +40, −1.05/s, −2.1/s if belt within
  480 of orbital radius (hard band); Wind Turbine 25, gen 75; Super 50 gen 100;
  Ultra 75 gen 125; Battery 100/50 cap 1500; Kinetic Turret 125 idle10/fire30;
  Machine Gun 175/50 idle20/fire60; Laser 200/75 +20 payload150?; Thruster 250
  20/40 payload1.5; Solar 250 gen `20+180·clamp(1-(dist-2000)/10000,0,1)`;
  Mass Converter 75 +50; Quantum 150/100 +100; Research Lab 50 +30 researching
  (~0 idle VM); Magnet 100/50 +20; Observatory 100/50 +40; Collector 250 +100;
  Satellite Launcher 200/200; Rocket Launcher 200/200.
- Mass Converter: rate 0.32, Quantum 0.416 (=0.32×1.3), ×dt×efficiency; slot-cap
  formula 14/20; spawn mass 15626; radius `min(500,sqrt(mass/density))`,
  maxHealth=radius×10; passive heal 5·eff HP/s near sun. VM: slots 5→7 ~60s→9
  ~120s, heal chip damage to full. (Replica caps 9/12 are NOT vanilla-verified.)
- Research (cost, prereq, duration s): Mass Conversion 50/0,15; Gas Condensation
  75/0,15; Turrets 100/25 req MassConv,25; Magnetism 150/50 req GasCond,35;
  Energy Storage 100/50 req GasCond,25; Optics 100/100 req Magnetism,45; Lasers
  200/100 req Turrets+Optics,60; Photovoltaics 100/50 req EnergyStorage,45;
  Satellites 100/100 req Optics+Photo+Thrusters,60; Thrusters 125/50 req
  MassConv,25; Rockets 125/200 req Turrets+Thrusters,60; Energy Shields 400/0
  req Lasers,60; Mining Drones 200/200 req Rockets+Satellites,60; Fighter Drones
  200/200 req Lasers+Mining,60; Geothermal 100/50 req EnergyStorage,45; Fuel
  Collection 50/50 req GasCond,25. Progress `+= dt_sec·lab_eff/duration`.
  **Every building upgrade = 40s** at full efficiency.
- Production solver: iterative ≤30, priority `int(cost/25)` cap 20, deficit scales
  rates (slow, not hard-block; VM −17% overshoot at 150/180).
- Satellite progress dt_ms/2000, rocket dt_ms/10000, launch cost 20/10 both.
- UI vanilla: build categories vertical left (Combat red/Energy green/Resources
  purple/Tech blue, grey if nothing unlocked), cards horizontal right, locked
  hidden, drag card→rotating dashed slot (~7°/s), Research blue panel / Upgrades
  yellow panel "Choose a building to upgrade" choose placed slot then click,
  Thrusters red panel drag dot, thrust persists until centred, star-system title,
  top-right planet list, wide thin Fuel/HP bars, circular fog boundary.
  Earth: patch colour reaches rim, segmented by touching colour, no dark ring
  (user 20:33 HKT; reconcile vs no-outline captures before finalising sprites).

### OVERRIDE (explicit user choice, isolate in overrides)
- Wind Turbine **+50/s** (vanilla +75), cost 25. Extractor −30/s.
  1 turbine + 2 extractors = −10/s.
- Battery/Capacity **2000 mAs** (vanilla 1500); full battery covers −10/s for
  200s; surplus charges, deficit drains at full efficiency till empty, then
  eff=production/use. Capacity = 4th HUD beside minerals/gas/energy, `X/2000 mAs (Ns)`.
- Compressed world scale spawn 850–1250 / belt 1650 (vanilla 13000–28000/5000) —
  **belt topology inverted vs vanilla**; adoption/flip decision open.
- Accurate scale at every zoom (no min-size enlargement), zoom re-focuses planet,
  free camera pan (vanilla pan UNVERIFIED), popup no overlay, square buttons.

### INFERENCE / UNVERIFIED (do not present as vanilla)
Collector fuel rate; thruster mineral burn + power scaling + payload 1.5 use;
converter dt-at-callsite + slot-from-radius formula + heal threshold; magnet pull;
demolish refund % (VM: condenser refund 18 shown; replica 50% invented);
upgrades selected-state cost/progress (never captured); turret manual vs auto
fire (VM mouse/space/right-click: no projectiles — do not assume manual fire);
camera pan/zoom limits; slot drag tolerance; research gradual cost-drain mechanism;
solar curve now exact (above), demolish formula structure seen, labels inference.

## 7. Learn + Bots (VM measured)

Working opener: Turbine(25,+75) → Extractor(50,−30, net45, ~3.8 min/s) → Lab(50)
→ Mass Conversion(50) → Turbine2 (net120) → Mass Converter(75,−50, slots5→9,
heal) → Gas Condensation(75) → Condenser(75,−40, ~1.0 gas/s) → Turrets(100/25)
→ Thrusters(125/50) → Kinetic(125,−10/−30) → Thruster bldg(250,−20/−40).
Energy trap: demand 30+40+50+10+20=150 (180 with lab); vanilla 2 turbines=150
(0.833 eff); override +50/s needs 3 turbines (4 with lab) — bots must compute
`ceil((demand+lab)/turbineGen)`, never run exactly 0 with combat/movement planned.
Bot rules: reserve converter slot; spend surplus >250 (hoarding 2300+ wasted);
identify cards by identity not position; verify build by resource/energy delta;
never blind-retry (overbuild fills slots); lead rotating slots; track menu
open/closed; slots full + no converter → research → destroy lab → converter →
grow → rebuild lab; check trajectory/asteroid density, thrust early small;
thrust persists, centre to stop; fuel 30min clock → Collector/sun strategy late.
Death cause observed: accumulated asteroid damage; converter heal is survival core.
Score stayed 0 despite hoarding — resources alone are not the objective.

## 8. Known bugs / open defects

1. Website `researchEndAt` eff formula freezes/reverses research at eff<1 —
   fix `dt*1000*(1-Math.max(0,eff))` (Gemini brief §3). **Not yet deployed.**
2. Fog arc `6.29` > 2π hairline — use `Math.PI*2`. **Not yet deployed.**
3. `desynchronized:true` — drop to `{alpha:false}`. **Not yet deployed.**
4. Category buttons rectangular 98×76 — make square. Thruster lock icon in Muse
   — remove. Card descriptions elongating Muse cards — remove.
5. Muse/website asset divergence until single-source deploy confirmed.
6. Multiplayer polling: client-authoritative, spoofable, damage-event loss risk.
7. `eff=0` Infinity — fixed website (guard), verify Muse.
8. Bots stall/hoard/energy trap — §7 fix pending.
9. Mass Converter progress bar overlapping fuel bar — fixed website, verify Muse.

## 9. References

- Decompile: `~/workspace/tmp_m28/DECOMPILE_REPORT.md` (~72% target constants)
- Gemini audit: `~/workspace/your_files/PLANETAR_GEMINI_AUDIT_PACKET_20261225.md`
- Gemini follow-up: `~/workspace/your_files/PLANETAR_GEMINI_FOLLOWUP_20261225.md`
- VM screenshots: `~/workspace/tmp_wine/live_*.png` (latest live_431+),
  watermark `~/workspace/goals/planetar-io-replica/hidden_files/vm_screenshot_sent.txt`
- Goal: `goal_5ff2d4883f68`, slug `planetar-io-replica`
- Schedules: `planetar-vm-ss-1m`, `planetar-vm-anti-stall-5m`, `planetar-decompile-3m`

## 10. Version history proto4–proto8 (2026-12-26)

### Proto4 — research zones
- Sun radius 525, hidden outside FOV; trajectory visible outside FOV.
- Research/build cards: divided icon/text zones, icon dominant, fixed-height
  centred text zone, long titles contained, no text-size tuning unless fit fails.
- Safe respawn lanes (tangential circular velocity, sun-safe annulus).

### Proto5 — balance / gravity / bots
- Upgrade jobs initially 9x mineral / 2.5x gas (later rebalanced, proto8).
- Massive asteroids: size + HP bar only, large mineral/gas drops, weapon bonus.
- Bot battle AI: fight / truce / flee by strength, turret arc, aim lead.
- Mass bar shows only `Mass - x.x`, static at max slots.

### Proto6 — gravity buff / turret / impact / inertia
- Turret barrel rotates to aim, ±80° firing arc from slot normal, bullets spawn
  at muzzle tip; outside arc = no fire.
- Bullet surface impact, no penetration, mass-scaled momentum + recoil.
- Thruster spool + mass inertia; collector exponential with 2000 cutoff.

### Proto7 — collector balance
- Collector profit only in unstable near-sun zone; fuel drain/capacity scale
  with planet mass (30:00 endurance at every size).
- Massive asteroid art locked to body rotation (no spinning facets).

### Proto8 — held batch (deployed at once, no split)
- Bullet swept hitboxes (planet/shield/building/asteroid), impact FX anchored
  to exact surface, momentum nerfed ~37%.
- Planet-planet contact: full positional separation, no overlap sticking.
- Converter aura centred on ring, contracting rings respawn/loop.
- Upgrade multiplier applies to upgrade job only; building upgraded tier costs
  normal base. Costs rebalanced 4.5x mineral / 1.5x gas: Extractor→Ultra
  225/225, Mass→Quantum 675/150, Wind→Super 225/0, Super→Ultra 340/0,
  Kinetic→Machine 790/75.
- Turret manual click/hold fires immediately at cursor; auto resumes after;
  single aim owner, no flicker.
- Thruster burns gas (player 1.7/s, bots 1.1/s full power).
- Gravity more exponential close / gentler far:
  `g=470/r^0.7 + 15·exp(-(r-575)/300)`; collector loosened
  `4.2·exp(-(d-650)/220)+0.8·exp(-(d-650)/1000)`, zero at r>=2000.
- Death screen icon rows (slots / mass / research unlocks separate).
- Respawn: slots `5+round((death-5)/3)`, death15 → 9 (max bonus);
  table death5–15 → 5,5,6,6,6,7,7,7,8,8,9. Retained mass 45% cap4.0
  (4.6 only death15). Fixed unlocks: death >=10 slots → Mass Conversion,
  >=13 slots → + Gas Condensation.
- Max slots 15, mass thresholds 0,0.6,1.5,2.8,4.6,7,10.2,14.4,19.9,27,36.2,
  max radius 150.
- Leaderboard: dead player removed immediately, including while holding
  death screen; planet count updates.
- Upgrades panel content-sized (max 780x540), left option boxes/text zone
  scaled proportionally, text centred; right panel text location unchanged.
- Bot retarget: if no weapon can hit current target (arc/range/sun LOS),
  retarget nearest hittable player/bot.
- Bullet impact FX same physics step/frame at exact surface, no delay,
  no duplicate delayed explosion.
- Bot minimum (pending at doc time): gun, thruster, collect (dive unstable
  zone, abort sun/HP), upgrade, higher techs where easy.
