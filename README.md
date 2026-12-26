# planetar.io-remake

A browser remake and evolution of m28's **planetar.io**: you are a living planet
orbiting a star. Build on your surface, research technology, grow by converting
mass, collect fuel from the star, fight other planets with turrets, lasers,
rockets, satellites and drones — and do not fall into the sun.

- **Play:** https://planetar-io-replica.pages.dev/
- **Multiplayer API:** https://planetar-api.tsaisteven1119.workers.dev/health
- **Current build:** `2026-12-26-proto8-satbalance` (protocol 8)
- **Status:** proto8 almost finished. Beta 1 preparation has started:
  full 8-planet Arena solar system + a new two-solar-system team conquest mode.
  See [`docs/BETA1_DESIGN.md`](docs/BETA1_DESIGN.md).

## Game modes

| Mode | Status | Description |
|---|---|---|
| Arena | Live | Public room with server bots. Beta 1: 3 teams, no time limit, full 8-planet solar system. |
| Singleplayer | Live | Solo against 8 local bots. |
| Room code | Live | Private room by code; share the link/code with friends. |
| Solar Conquest (2 teams, 2 solar systems) | Beta 1 design | Conquer the opponent team's solar system. Defenders win fights by forcing attackers into their own star. See Beta 1 design. |

Beta 1: both Arena and Solar Conquest will be available as Singleplayer,
public Multiplayer, and private Room code.

## How to play

- **Build:** open Build, choose a category, drag a card onto a surface slot.
- **Research:** open Research; some buildings and systems need technology first.
  Upgrades convert every placed building of that type after a 40s job.
- **Move:** drag in the Thrusters panel. Thrust burns gas. Emergency overdrive
  to 150% unlocks only when falling into the sun and drains battery capacity.
- **Fight:** hold/click to fire every turret whose arc can aim at the cursor.
  Guns, laser and rockets are manual; satellites and fighter drones are automatic.
- **Survive:** fuel always drains. A Collector refuels near the star, but the
  profitable zone is the unstable inner orbit. Fuel capacity grows from
  **30 minutes at 5 slots to 60 minutes at 15 slots**.
- **Grow:** Mass Converter / Quantum Mass Converter turn gas + energy into mass,
  slots and healing. There is no passive base heal.

## Current balance snapshot (proto8)

| System | Value |
|---|---|
| HP cap | 1000 at 5 slots → 1250 at 15 slots, player = bot |
| Kinetic Turret | 15 damage, 0.20s |
| Machine Gun | 12 damage, 0.12s |
| Laser Turret | 5 damage per 0.10s tick, 1 gas/s per laser while firing |
| Rocket | 100 damage, splash radius 50 decaying 100 → 25, 4s cooldown, 30 minerals + 15 gas + 600mAs battery spike |
| Satellite | 6 damage / 0.8s (exploration-first, weaker in battle than Fighter Drone); production 40 minerals + 10 gas, 90s life, cap 3/launcher |
| Mining Drone | 30 minerals, 90s life, cap 3, +0.8 minerals/s |
| Fighter Drone | 45 minerals, 90s life, cap 3, 12 damage / 0.8s (the battle unit) |
| Energy Shield | Blocks 25% damage; upkeep 4 minerals/s; off at 0 minerals, recharges at 20 |
| Converter heal | Mass 15 HP/s, Quantum 22 HP/s, gas + energy efficiency required |
| Geothermal Plant | 180 energy at full HP → 0 at 20% HP and below |
| Collector | Range 2150; strong only in the inner unstable zone |
| Emergency thruster | 150% overdrive when sun-falling; 125mAs/s per thruster at full overdrive |
| Entity mass | `radius² / 100 × density`; spawn Earth mass 25, max Earth 225 |
| Laser vs asteroids | Pierces mass ≤ 25, blocked by mass > 25 and by planets |

Player and bot weapon stats, production costs and upkeep are kept identical.
Bot behaviour differs (aim, stance, navigation), bot numbers do not.

## Repository layout

| Path | Purpose |
|---|---|
| `index.html` | Complete game client: canvas renderer, simulation, UI, sprites, solo bots |
| `worker.js` | Cloudflare Worker + Durable Object: rooms, Arena, server bots, validation, snapshots |
| `README.md` | This file |
| `CHANGELOG.md` | Proper version history: milestones + full commit appendix |
| `docs/DOCUMENTATION.md` | Architecture, mechanics, provenance, known gaps |
| `docs/BETA1_DESIGN.md` | Beta 1: 8-planet Arena + Solar Conquest team mode design and implementation plan |
| `wrangler.toml` | Cloudflare configuration |

One codebase only. The website is the runtime/visual benchmark. The Muse
artifact is an iframe wrapper around the same website, never a fork.

## Deploy

Cloudflare Pages serves the repository root on `main`; pushing `index.html`
deploys the client. The Worker must be deployed separately when `worker.js`
changes, then verified:

```sh
# client: push to GitHub main, wait for Pages, then check build id
curl -s https://planetar-io-replica.pages.dev/ | grep -o '2026-[0-9-]*-proto[0-9]-[a-z0-9-]*' | head -1
curl -s https://planetar-api.tsaisteven1119.workers.dev/health
```

Both must report the same build before a release is called live. Syntax-check
before every push:

```sh
python3 -c "import pathlib;s=pathlib.Path('index.html').read_text();a=s.index('<script>')+8;b=s.rindex('</script>');pathlib.Path('/tmp/client.js').write_text(s[a:b])"
node --check /tmp/client.js
cp worker.js /tmp/worker.mjs && node --check /tmp/worker.mjs
```

## Provenance labels

Constants in code and docs carry one of four labels:

- **VANILLA** — verified from the original game by decompilation or Wine VM play.
- **OVERRIDE** — explicit design choice for this remake, different from vanilla.
- **INFERENCE** — best-supported mapping, not yet directly verified.
- **UNVERIFIED** — placeholder/guess; do not present as vanilla.

Weapon damage/fire-rate values are OVERRIDE balance: vanilla turret ranges and
firing power were found, vanilla weapon damage was not isolated.

## Roadmap

1. **Proto8 finish:** final playtest pass, bug fixes only, documentation frozen.
2. **Beta 1 Arena:** Mercury → Neptune orbiting planets, Earth orbit reserved
   for player spawns, far outer system, fuel navigation, satellite/observatory
   planet discovery.
3. **Beta 1 Solar Conquest:** two stars, two teams, capture opponent planets and
   star, defenders force attackers into their star.
4. **Later:** shared simulation core, stronger server authority, accounts/stats,
   more star systems, colonisation if it proves fun.

See [`CHANGELOG.md`](CHANGELOG.md) for version history and
[`docs/BETA1_DESIGN.md`](docs/BETA1_DESIGN.md) for the Beta 1 plan.

## Modes
- Play: public arena. Singleplayer: local bots. Room: private code.
- Sandbox: password-gated local mode, 20 bots, full level, everything unlocked.
- How to play / Records buttons in lobby: building explanations, achievements, play records.

## Current scale (beta1-scale3, 2026-12-26)
Sun r1400; Mercury orbit 2800 r260; Venus 4000 r340; Earth spawn 5600-7200; Mars 9000 r300; gas belt 11000 (width 1600); Jupiter 15000 r900; Saturn 22000 r800; Uranus 30000 r620; Neptune 40000 r600; boundary 50000.
Modes: Play (public arena), Singleplayer, Room, Sandbox (password-gated, 20 bots, full unlock). Lobby help popup documents all buildings/research with icons; achievements + play records stored locally.
