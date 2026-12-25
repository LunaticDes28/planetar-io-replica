# planetar.io-remake

Single source of truth for the planetar.io-remake. The Muse artifact and the
Cloudflare Pages website must both be built/deployed from this code — no forks.

- `index.html` — game client (canvas, vanilla-measured tables, user overrides labelled in code)
- `worker.js` — Cloudflare Worker API (rooms, Durable Object `ROOMS`/`Room`)

Live: https://planetar-io-replica.pages.dev/
API: https://planetar-api.tsaisteven1119.workers.dev

## Deploy

Cloudflare Pages project `planetar-io-replica` is connected to this
GitHub repository (production branch `main`, no build command, output dir `/`)
so every push deploys the same code that is in git. Until git integration is
connected, deploy the repo checkout with:

```sh
npx wrangler pages deploy . --project-name planetar-io-replica
npx wrangler deploy worker.js --name planetar-api
```

Verify after deploy: live `index.html` must be byte-identical to the repo file.

## Version history

- proto4 research zones, sun525/FOV, card icon/text zones, safe respawn
- proto5 balance/gravity/bot battle, massive asteroids
- proto6 turret arc/muzzle, surface impact/momentum, thruster spool/inertia
- proto7 collector unstable-zone balance, mass fuel, asteroid art lock
- proto8 held batch at once: swept hitboxes, planet contact, converter aura,
  manual turret fire, thruster gas, exponential gravity, loosened collector,
  death icon rows, respawn formula/unlocks 10/13 slots, max15 slots,
  leaderboard death clean, panel scale, bot retarget, immediate impact FX,
  upgrade costs 4.5x/1.5x. Bot gun/thruster/collect/upgrade/higher-tech pending.
