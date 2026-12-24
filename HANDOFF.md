# PUSH YOUR FRIENDS — Development Handoff

## Milestone Checklist

- [x] **M0 — Project Foundation**: Monorepo (`apps/web`, `apps/server`, `packages/shared`, `packages/game-config`, `packages/game-engine`), TypeScript, Vite, Three.js, Rapier 3D (`@dimforge/rapier3d-compat`), Colyseus 0.18, build/typecheck scripts.
- [x] **M1 — Character Movement**: Cartoon character mesh with procedural animations (`idle`, `walking`, `running`, `jumping`, `falling`), Test Arena 3D scene & Rapier colliders, third-person orbit camera, desktop (WASD/Space/Shift/Mouse drag) + mobile touch controls (virtual joystick + Jump/Sprint buttons), authoritative Colyseus `BrawlerRoom` syncing movement.
- [x] **M2 — Physics Foundation**: Tuned character controller (coyote time, hard landing), bounded knockback impulse accumulation (`applyKnockback`), diminishing returns during recovery, `stumbling` / `stunned` / `getting_up` states, anti-stun-lock recovery immunity, and procedural animations + 4 passing physics stability tests.
- [ ] **M3 — Combat**: Punch, push, grab, drag, lift, throw, per-player cooldowns, hit validation, multi-attacker simultaneous combat.
- [ ] **M4 — First Arena (Sky Islands)**: Main & surrounding islands, rotating hammer, moving platforms, bounce pads, breakable floors, falling obstacles.
- [ ] **M5 — First Playable Game Loop**: Match countdown, spawning, Last One Standing, knockouts, spectating, winner detection, results, rematch.
- [ ] **M6 — Real Multiplayer**: Client-side prediction, server reconciliation, remote interpolation, 8-player stress tests.
- [ ] **M7 — Matchmaking**: Public matchmaking, private rooms, room codes, invite links, ready state, reconnection.
- [ ] **M8 — Game Modes**: Team Knockout, King of Platform, Bomb Panic, Floor Collapse, Pushball.
- [ ] **M9 — Map Expansion**: Crazy Factory, Tropical Trouble, Neon Arena, Lava Platforms, Toyland.
- [ ] **M10 — Progression**: PostgreSQL/Neon persistence, profiles, XP, coins, cosmetics, achievements, daily challenges.
- [ ] **M11 — Polish**: Audio, particles/VFX, screen shake, mobile polish, performance tuning.
- [ ] **M12 — Release Preparation**: Load testing, browser compatibility, security validation, CrazyGames SDK.

## Technical Decision Log

1. **Monorepo & Package Manager**: `pnpm` workspaces with `@pyf/shared`, `@pyf/game-config`, `@pyf/game-engine`, `@pyf/server`, and `@pyf/web`.
2. **Physics Engine**: `@dimforge/rapier3d-compat` chosen so the exact same Rapier WASM module initializes cleanly via `initPhysics()` in both Node.js (server) and browser ESM (future client prediction) without bundler WASM plugin issues.
3. **Multiplayer Stack**: Colyseus 0.18 (`colyseus`, `@colyseus/ws-transport`, `@colyseus/schema`, `@colyseus/sdk`) with a 60 Hz fixed-timestep authoritative physics loop and 20 Hz state patch broadcast.
4. **Dev Proxy**: `apps/web/vite.config.ts` proxies `/matchmake` and Colyseus room WebSocket paths (`^/[A-Za-z0-9_-]{8,12}/[A-Za-z0-9_-]{8,12}`) to `localhost:2567` for same-origin local development.

## Known Issues

- **Webview Browser Sandbox 403 on `/matchmake`**: In the remote `webview_browser` tool, `POST http://localhost:5173/matchmake/joinOrCreate/brawler` returned `403 Forbidden` (and direct `localhost:2567` failed CORS preflight), even though `curl` with full browser headers returns `200 OK` and a 2-client Node `@colyseus/sdk` test connects and simulates physics cleanly. Needs verification in a standard desktop browser.
- **Missing `favicon.ico`**: Browser logs a benign 404 for `/favicon.ico` (cosmetic).

## Next Step Instructions

1. Proceed to **M3 — Combat**:
   - Implement directional **Punch**, **Push**, **Grab**, **Drag**, **Lift**, and **Throw** in `packages/game-engine` and `apps/server`.
   - Enforce per-player independent cooldowns, attack IDs/deduplication, range/direction validation, and 1-to-1 grab rules (grabbed players remain punchable/pushable; grabs break cleanly on disconnect/elimination/distance).
   - Add Left Mouse (punch), Right Mouse (grab/throw), and mobile Punch/Grab buttons in `apps/web`, plus hit/grab visual feedback.
   - Test simultaneous multi-attacker combat scenarios (Tests C, D, E, F, H from Section 19).
