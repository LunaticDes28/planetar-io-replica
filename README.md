# planetar.io replica

Single source of truth for the planetar.io replica. The Muse artifact and the
Cloudflare Pages website must both be built/deployed from this code — no forks.

- `index.html` — game client (canvas, vanilla-measured tables, user overrides labelled in code)
- `worker.js` — Cloudflare Worker API (rooms, Durable Object `ROOMS`/`Room`)

Live: https://planetar-io-replica.pages.dev/
API: https://planetar-api.tsaisteven1119.workers.dev

## Deploy

Cloudflare Pages project `planetar-io-replica` should be connected to this
GitHub repository (production branch `main`, no build command, output dir `/`)
so every push deploys the same code that is in git. Until git integration is
connected, deploy the repo checkout with:

```sh
npx wrangler pages deploy . --project-name planetar-io-replica
npx wrangler deploy worker.js --name planetar-api
```

Verify after deploy: live `index.html` must be byte-identical to the repo file.
