# Hidewild 6
A playable browser-based 3D woodland hide-and-seek prototype, built with Three.js and an authoritative Node multiplayer server.

## Run
Requires Node 22.12+.

```
npm install
npm run dev
```
Open http://localhost:5173. Create a room and share its six-character code. Other browsers must use the same server address. On your Wi-Fi, open `http://YOUR_COMPUTER_LAN_IP:5173` on another computer. Allow the server through your local firewall if needed. Solo practice adds four simple bots. Click **Start round**, then click **Click to explore** to capture the mouse.

Production: `npm run build && npm start`, then open http://localhost:3011. Set PORT to customize the production port. Internet play requires deploying this Node server behind HTTPS with support for long-lived server-sent events; no hosting has been provisioned.

## Controls and rules
WASD walk · Mouse look · Shift sprint · C hold crouch · Space jump · E tag · Esc release mouse.
Host starts with at least two players. One seeker rotates each round. Hiders get 25 seconds to hide, then the seeker gets 180 seconds to find everyone. Tags require a clear line of sight and a distance below 2.5 meters. Caught players stop moving. At least one surviving hider means a hider win. The host can start another round.

## Implementation and limits
Server simulation runs at 20 Hz with normalized movement, server-owned roles and timers, stamina, gravity, jumping, wall/tree/rock collision and line-of-sight tags. SSE carries snapshots; authenticated HTTP requests carry inputs. Client interpolates avatars and animates limbs. Cabins have enterable doorways. Camera pulls closer to avoid walls. Procedural forest and cabins require no downloaded art; optional web fonts fall back locally. Wind audio is synthesized after clicking Sound.

This is a stylized prototype, not photorealistic or an MMO: one 190-meter-square flat map, ten players per room, simple bot steering, box-based collisions, no climbing, accounts, persistence, matchmaking, voice chat, mobile touch controls, or reconnect recovery. Rooms live in one process and disappear after all human players disconnect. Seeker vision during hiding is obscured visually; a modified client could inspect snapshots. For competitive public hosting, add visibility filtering, abuse limits, session expiry, and stronger network resilience.

## Vercel deployment
Vercel hosts the Vite frontend. The authoritative multiplayer server must run as a persistent Node process; its in-memory rooms cannot reliably be shared across independent Vercel Function instances.

1. Deploy this repository to a Node-capable host using `npm ci && npm run build` and `npm start`. The host supplies `PORT`; `/api/health` is the health endpoint. Use one server instance while rooms are held in memory.
2. Import this repository into Vercel. `vercel.json` configures the Vite build.
3. Set `VITE_GAME_SERVER_URL` in Vercel to the backend HTTPS origin (no trailing slash), then deploy/redeploy.
4. Test creating a room and joining from another browser before sharing the public game link. A frontend-only deployment displays the world and tour, but cannot create rooms or run solo practice without the backend.

Do not put secrets in `VITE_` variables: they are included in the public browser bundle.

### Persistent backend hosting
`render.yaml` defines a free Render web service with the existing health endpoint and Node 24. Connect the private GitHub repository to Render and create a Blueprint from this file. Free instances sleep after idle periods, so first connections can be slow and rooms reset when the process restarts. For a container host, the Dockerfile packages the same single-process server. Keep one instance until room state is moved to shared storage.

### Live deployment
- Frontend: https://hidewild.vercel.app
- Backend: https://hidewild-server.onrender.com
- Backend health: `/api/health`

The production frontend connects directly to the Render backend. Vercel also forwards `/api/*` for existing clients. E sends a dedicated tag request; the visible Tag button uses the same action and explains invalid attempts. Free backend instances can take roughly a minute to wake after inactivity.
