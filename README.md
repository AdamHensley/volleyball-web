# volleyball-web

React client for Sandbagger Sport, a beach volleyball app: players, skill-balanced teams, tournaments and (later) leagues.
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

## Deploys

`.github/workflows/deploy.yml` publishes the client to Firebase Hosting, a static host with a
global CDN. It logs in to Google Cloud with no keys.

| Trigger | Site | Calls |
|---|---|---|
| Merge to `main` | https://hensley-volleyball-staging.web.app | Staging API |
| Tag `vX.Y.Z`, after approval | https://sandbaggersport.com | Production API |
| Run the workflow manually with a version | Production, for rollback | Production API |

Vite puts the API URL in the bundle at build time, so each environment gets its own build of the
same commit, configured by `.env.staging` and `.env.production`. The version at the bottom of the page
is the release's tag in production and the commit on staging. Every deploy ends with
`scripts/smoke-test.sh`, which checks that the site loads and that its API accepts calls from it.

**One-time setup:** the sites and the deployer identity come from
[volleyball-api's infra](https://github.com/AdamHensley/volleyball-api/tree/main/infra). In this
repo, add the variables its bootstrap script prints (`GCP_PROJECT_ID`, `GCP_WIF_PROVIDER`,
`GCP_DEPLOY_SA`), and create `staging` and `production` environments with yourself as a required
reviewer on `production`.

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
| `VITE_API_BASE_URL` | API URL for deployed builds. Leave empty in development. Deployed values are in `.env.staging` and `.env.production`. |
| `VITE_FARO_URL` | Grafana collector for browser telemetry. Empty turns it off. |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_PROJECT_ID` | Firebase project for sign-in. The project ID must match the API's `FIREBASE_PROJECT_ID`. Empty hides sign-in. |
| `VITE_APPLE_SIGN_IN` | `true` shows the Apple button, once Apple is set up in Firebase. |

## Sign-in

People sign in with Google, Apple or a link sent to their email, all through
[Firebase Authentication](https://firebase.google.com/docs/auth/web/start). Firebase keeps them signed
in on their device and renews the ID token every hour. The API client attaches the token to every
request, and the API verifies it. Setup steps are in
[volleyball-api's README](https://github.com/AdamHensley/volleyball-api#sign-in).

To sign in locally, copy the two Firebase values from `.env.staging` to `.env.local`.

## Directors

Only approved directors see **Your events** and **Your players**. Anyone else who signs in can ask to be one, and
sees whether their request is waiting or was declined. **Your events** is on the events page, where **Create new event**
opens the form in place of the list. **Your players** has its own page at `/players`, linked from the bar.
Admins approve, decline and remove directors at `/directors`, linked from their home and account pages. The API decides who is an admin and refuses everyone else. See
[volleyball-api's README](https://github.com/AdamHensley/volleyball-api#directors).

Directors can name their company on their account page. Everyone who opens one of their events with its code sees the
name. Each director's player list stays private to them.

## Navigation bar and account page

Every page is wrapped in `src/components/Page.tsx`, which draws the bar at the top. On the left is the company or club
the page belongs to: the event's on `/join`, the director's own elsewhere, and Sandbagger Sport if there's none. The links to
the pages that the person can open are the same everywhere, with the open one in bold. A page can add its own, such as
**Bracket** on an event. The right side leads to `/account`. That is where people
change their profile and company name, ask to be a director and sign out.

## Going between pages

`src/navigation` opens the app's own links without reloading it, so people stay signed in. Links are plain `<a href>`s.
The page they were on stays, under a spinner, until the next one has loaded. A component that loads something calls
`useLoading` to take part in that. One with changes that aren't saved calls `useUnsavedChanges`, so that people are asked
before they leave. Every page that opens also asks the API again who is signed in, in the background, to notice when
someone became a director.

## Home and events pages

Once someone signs in, the home page shows their next tournament with a countdown. For a director, that is the next one
they run or play in. `/events` lists their upcoming tournaments. The **Past events** link next to the list's heading leads
to `/events/past`, the same page with the ones that are over, ten at a time. Leagues say **Coming soon** until the API has them.

An event is upcoming until the end of its day. Its start time is on the clock where it is, in the time zone of the device
that first set it. Events from before there were start times count down in days, until a director adds one.

## Player profiles

Anyone who signs in can create a player profile on their account page. The events page lists the upcoming and past
events they play in. Directors search for profiles under **Find players**, on the players page and in the team builder, and add
people to their own list. Photos are cut to a 400-pixel square in the browser (`src/profile/shrinkPhoto.ts`) before
they are sent. The rules are in [volleyball-api's README](https://github.com/AdamHensley/volleyball-api#player-profiles).

## Event codes

Every event has an 8-character code. Its organizer shares it from **Your events**, as text, a link or a QR
code. `/join?code=<code>` shows the event and the names of its players to anyone, without an account, and the home page has a field to
type it in. The API makes the codes and decides when they stop working, which is the day after the event.

## Teams

`/teams/<event ID>` shows an organizer their event's teams and bracket, opened with **Teams** in **Your events**.
The **Edit mode** switch in the bar turns on everything that changes the event, and is off when the page opens.
Players are dragged with [dnd kit](https://dndkit.com), or chosen with a tap and then placed with another.
The players without a team are listed on the left, or above the teams on a phone, with a search by name or skill level.
Every change is saved. Teams that break the event's size or coed mix are saved too, with a warning.
**Make balanced teams** asks who is playing and has the API split them into teams of even skill, which replace the
ones on the page and can be undone. Pressing it again can give different teams.
People with the event's code see the names of everyone on a team in one list, but not the teams until the bracket is
published.

## Brackets

Below the teams, a director makes a single or double elimination bracket, looks it over and publishes it with one
button. `/join?code=<code>` then shows the bracket and the teams, and stops when it's unpublished. While it's
published, players can still move between teams, but teams can't be added or removed.

The API decides who plays whom. `src/bracket/layout.ts` only works out where each match is drawn: a column for each
round, and every match halfway between the two that lead to it. On a phone the bracket scrolls sideways.

## Privacy policy

[`privacy.html`](privacy.html) is served at `/privacy`, and Google's sign-in consent screen links to it.
Update it, and its date, in the same PR as any change to what the app collects, stores or shares.

The policy promises to delete an account within 30 days of a request. That is two steps by hand, in this order:

1. In the Firebase console, under **Authentication > Users**, copy the account's **User UID**, then delete the account.
2. In the Neon console, run this on the production database:

   ```sql
   DELETE FROM competitions WHERE organizer_id = '<User UID>';
   DELETE FROM players WHERE organizer_id = '<User UID>';
   DELETE FROM player_profiles WHERE account_id = '<User UID>';
   DELETE FROM director_requests WHERE account_id = '<User UID>';
   DELETE FROM director_companies WHERE account_id = '<User UID>';
   DELETE FROM director_access WHERE account_id = '<User UID>';
   ```

   This removes their teams too.

## Observability

The client reports page loads, errors and traces to Grafana Cloud with the
[Faro Web SDK](https://grafana.com/docs/grafana-cloud/monitor-applications/frontend-observability/).
Each API call carries a `traceparent` header, so one trace covers the browser and the API. Setup is in
[volleyball-api's observability guide](https://github.com/AdamHensley/volleyball-api/blob/main/observability/README.md).

## Contributing

Work follows GitHub Flow: one short-lived branch per issue, merged by PR with green CI.
Merges to `main` deploy to staging, and `vX.Y.Z` tags deploy to production.
See [CONTRIBUTING.md](CONTRIBUTING.md).
