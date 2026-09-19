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

## Bot behavior
Bots use server-side game AI with obstacle-aware routes. Hiders choose cover, crouch at hiding spots, and relocate when discovered. Seekers patrol likely hiding places, chase visible opponents, and investigate their last known position. Difficulty changes reaction time and detection range; no external AI service is required.

## Rooms and reconnects
A disconnected player keeps their slot for 60 seconds. Refreshing the same tab resumes it from session storage. Rooms and sessions are kept in memory, so server restarts erase them; expired codes show a specific explanation. Rounds in progress reject new players. Free hosting may take about a minute to wake. This is a single-instance prototype with no accounts, persistence or matchmaking.

## Hosting
Frontend runs on AWS Amplify Hosting; the API runs on AWS Elastic Beanstalk. Both are AWS-native, no Vercel or Render accounts involved.

**Frontend (Amplify).** `amplify.yml` at the repo root drives the build: `npm ci` then `npm run build --workspace @hidewild/web`, publishing `apps/web/dist`. In the Amplify console, keep the app's root at the repository root and set the environment variable `VITE_GAME_SERVER_URL` to the Elastic Beanstalk API origin (e.g. `https://hidewild-api.<region>.elasticbeanstalk.com`) before building, since Vite inlines it at build time.

**API (Elastic Beanstalk), free tier.** The root `Dockerfile` builds both workspaces and starts `node apps/api/dist/main.js` on port 3011. `.ebextensions/healthcheck.config` pins the environment to stay inside the AWS free tier:
- `EnvironmentType: SingleInstance` — no Application Load Balancer, since an ALB is billed hourly and isn't covered by the free tier.
- `InstanceType: t3.micro` — the free-tier-eligible size in most regions (a few regions, e.g. older ones, give `t2.micro` instead; check the [free tier instance table](https://aws.amazon.com/free/) for your region and adjust if needed).
- Health check path `/api/health`.

Deploy it:
```
eb init -p docker hidewild-api
eb create hidewild-api-env --single --instance-type t3.micro
eb deploy
```
The free tier gives 750 instance-hours/month for 12 months, which covers one instance running continuously — don't run a second environment/instance alongside it or you'll exceed the free hours.

Note: EB's Docker platform builds the image on the instance itself. `npm ci` + `tsc` + `vite build` inside `node:24-alpine` can be slow or run tight on memory on a 1 GB `t3.micro`. If `eb deploy` times out or the instance shows out-of-memory in `eb logs`, build and push the image to Amazon ECR from your machine or CI instead, and point EB at that image via a `Dockerrun.aws.json` (`{"AWSEBDockerrunVersion": "1", "Image": {"Name": "<account>.dkr.ecr.<region>.amazonaws.com/hidewild-api:latest"}, "Ports": [{"ContainerPort": 3011}]}`) rather than building in place.

The API already sends permissive CORS headers, so the Amplify-hosted frontend can call it cross-origin. One running instance is required while room state is kept in memory; redeploys or instance replacement reset rooms, so issue fresh codes after either.

## Public rooms, squads, and progression

Choose a map and Classic (one seeker) or Squad Hunt (up to two or three seekers). Quick Join matches an open public room with the same map and seeker setting, or creates one. Public rooms start after 20 seconds and fill empty places up to six players with bots. Rooms hold at most ten players. Active rounds do not accept late joins. Seekers are randomly selected each round and never exceed half the player count. All seekers are frozen for the same 25-second countdown; the hunt remains three minutes. Ready indicators are advisory for the host, and public rooms retain their scheduled start.

The hiding team wins when at least one hider survives; otherwise the seeking team wins. Completed rounds award 25 XP, wins add 100 XP, and successful tags add 10 XP. Every 200 XP earns a level. Browser-local bearer credentials identify a player's profile; clearing site data loses that identity. This is casual progression, not an account-backed competitive ranking system.

Set `PROFILE_STORE` to a file on a persistent writable volume (default `data/profiles.json`). Use one API instance: rooms and recordings are in memory, while progression is saved on disk. Ephemeral hosting disks will lose progression on replacement/redeployment; a persistent volume is required for durable rankings.

Room chat supports text and opt-in recorded voice messages (20 seconds, maximum 256 KiB), with preview, discard, and explicit send. These are not live calls. Recordings are retrieved only with a session token belonging to the same room. The last 50 messages are retained for the room lifetime. Recording requires HTTPS (or localhost) and microphone permission; WebM, Ogg, and MP4 capture are supported when offered by the browser. Actual audio capture/playback should also be checked on target iOS and Android devices.

The field guide covers maps, squads, matchmaking, chat, spectating, and XP. It uses a high-DPI real-time Three.js demonstration with soft shadows, cinematic framing, pause controls, and reduced-motion support in place of the old low-resolution WebM loops.
