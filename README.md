# volleyball-web

React client for a beach volleyball app: players, skill-balanced teams, tournaments and (later) leagues.
Built with React 19, TypeScript and Vite.

Backend: [volleyball-api](https://github.com/AdamHensley/volleyball-api)

## Run locally

Requires Node 22+. Start [volleyball-api](https://github.com/AdamHensley/volleyball-api) on port 8080, then:

```bash
npm install
npm run dev
```

Open http://localhost:5173. The badge on the page shows whether the client can reach the API.
The dev server forwards `/api` requests to `http://localhost:8080`, so no CORS setup is needed
locally. Set `API_PROXY_TARGET` to point it somewhere else.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm test` | Unit tests (Vitest and Testing Library) |
| `npm run lint` | Lint with oxlint |
| `npm run typecheck` | Type check |
| `npm run build` | Production build to `dist/` |
| `npm run gen:api` | Regenerate API types from the backend's OpenAPI spec |

## CI

Every PR runs lint, type check, unit tests and a production build, plus a dependency review that
fails on high-severity vulnerabilities. Dependabot opens weekly update PRs for npm packages and
GitHub Actions.

## API contract

The backend publishes an OpenAPI spec, and `npm run gen:api` turns it into TypeScript types in
`src/api/schema.d.ts`. Requests go through a typed client (`src/api/client.ts`, built on
openapi-fetch), so a change to the API that breaks the client fails the type check instead of
failing at runtime.

By default `gen:api` reads the spec from a locally running API. To use a file instead:

```bash
API_SPEC=../volleyball-api/target/openapi.json npm run gen:api
```

The generator runs with TypeScript 5 through `npx`, because openapi-typescript doesn't support
TypeScript 7 yet. The app itself uses TypeScript 7.

## Configuration

| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | API URL for deployed builds. Leave empty in development. See `.env.example`. |

## Contributing

Work follows GitHub Flow: one short-lived branch per issue, merged by PR with green CI.
Merges to `main` deploy to staging, and `vX.Y.Z` tags deploy to production.
See [CONTRIBUTING.md](CONTRIBUTING.md).
