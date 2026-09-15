# Hidewild 7

A multiplayer 3D woodland hide-and-seek game. The npm workspaces monorepo contains:

- `apps/web`: React 19 interface, Three.js world renderer, pointer-based mobile controls and original Web Audio score.
- `apps/api`: NestJS application with a controller, injectable game service, and authoritative 20 Hz room simulation.
- `packages/game`: shared world geometry, collision, acceleration/braking physics, sight and tagging rules.
- `tests`: API lifecycle and gameplay regression tests.

## Run locally
Node 24 recommended.

```
npm ci
npm run dev
```
Open http://localhost:5173. API runs on 3011; the dev launcher waits for API health before starting Vite. Set `PORT` and `WEB_PORT` for alternate local ports. `npm run build` builds both applications; `npm start` starts the compiled NestJS API. `npm test` compiles and tests the API and shared rules.

## Play
Desktop: WASD move, click the scene for mouse-look (Escape releases it), Shift sprint, C crouch, Space jump, E tag. Touch devices use a joystick, drag-to-look and large action buttons. Sprint is held; crouch toggles. Inputs reset on blur, canceled touches and menus.

Create a room and send its code or invite link. At least two players are needed; solo practice adds four bots. The host starts a round. The seeker waits behind a blindfold with a **25-to-0 countdown**, then hunts for three minutes. A tag needs a hider within 2.5 meters and clear sight. Hiders win if anyone survives. The seeker is chosen randomly from all players each round, including the first round. The same player can be selected again.

The original soundtrack, **Secrets in the Pines**, uses soft plucked notes, sustained chords and a heartbeat during the hunt. There is no noise-radio source or external music asset. The browser speaks the blindfold countdown from 25 to 0 while ducking the music; speech follows the server timer without a backlog. Enable Music to start it; background tabs suspend playback.

Solo practice offers Low, Normal, Medium, High and Very High difficulty. Low has slow bots, exact direction/distance hints and 3.5-meter tags; Normal has approximate hints and 3-meter tags; Medium has nearby hints and standard tags. High and Very High remove hints, with sprinting bots on Very High. Multiplayer retains the standard rules.

## Rooms and reconnects
A disconnected player keeps their slot for 60 seconds. Refreshing the same tab resumes it from session storage. Rooms and sessions are kept in memory, so server restarts erase them; expired codes show a specific explanation. Rounds in progress reject new players. Free hosting may take about a minute to wake. This is a single-instance prototype with no accounts, persistence or matchmaking.

## Hosting
- Frontend: https://hidewild.vercel.app
- API: https://hidewild-server.onrender.com/api/health

Vercel builds the web workspace and serves `apps/web/dist`. Set `VITE_GAME_SERVER_URL` to the API origin; `/api/*` forwarding also supports existing clients. Keep Vercel's project root at the repository root.

Render builds the root Dockerfile with Node 24 and runs `apps/api/dist/main.js`. The `render.yaml` alternative specifies the same start command and `/api/health` check on its free plan. One server instance is required while room state is in memory. Deployment or free-tier sleep resets rooms; issue fresh codes after a restart.
