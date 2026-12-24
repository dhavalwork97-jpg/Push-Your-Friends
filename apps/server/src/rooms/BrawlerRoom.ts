import { type Client, Room } from "colyseus";
import {
  PLAYER_COLORS,
  SIMULATION_CONFIG,
  TEST_ARENA_CONFIG,
} from "@pyf/game-config";
import { PhysicsWorld } from "@pyf/game-engine";
import { NETWORK_MESSAGES, type PlayerInput } from "@pyf/shared";
import { BrawlerRoomState, PlayerSchema } from "./BrawlerRoomState.js";

const DEFAULT_INPUT: PlayerInput = {
  seq: 0,
  timestamp: 0,
  moveX: 0,
  moveZ: 0,
  yaw: 0,
  jump: false,
  sprint: false,
  punch: false,
  grab: false,
  interact: false,
};

export class BrawlerRoom extends Room<{ state: BrawlerRoomState }> {
  public maxClients = SIMULATION_CONFIG.MAX_PLAYERS_PER_ROOM;
  private physics!: PhysicsWorld;
  private latestInputs = new Map<string, PlayerInput>();
  private spawnCounter = 0;
  private accumulator = 0;
  private lastTickTime = 0;
  private tickIntervalId?: ReturnType<typeof setInterval>;

  public onCreate(): void {
    this.setState(new BrawlerRoomState());
    this.state.arenaId = TEST_ARENA_CONFIG.id;

    this.physics = new PhysicsWorld(TEST_ARENA_CONFIG);

    // Broadcast Colyseus state patches at SNAPSHOT_RATE (20Hz)
    this.setPatchRate(1000 / SIMULATION_CONFIG.SNAPSHOT_RATE);

    this.onMessage(NETWORK_MESSAGES.PLAYER_INPUT, (client, rawInput: unknown) => {
      const validated = this.validateInput(rawInput);
      if (validated) {
        this.latestInputs.set(client.sessionId, validated);
      }
    });

    this.lastTickTime = performance.now();
    this.tickIntervalId = setInterval(() => {
      this.fixedUpdateLoop();
    }, 1000 / SIMULATION_CONFIG.TICK_RATE);
  }

  public onJoin(client: Client, options?: { name?: string }): void {
    const spawnIndex = this.spawnCounter % TEST_ARENA_CONFIG.spawnPoints.length;
    const colorIndex = this.spawnCounter % PLAYER_COLORS.length;
    this.spawnCounter++;

    const spawn = TEST_ARENA_CONFIG.spawnPoints[spawnIndex];
    const playerName =
      typeof options?.name === "string" && options.name.trim().length > 0
        ? options.name.trim().slice(0, 16)
        : `Friend ${this.spawnCounter}`;

    this.physics.addPlayer(client.sessionId, spawn);
    this.latestInputs.set(client.sessionId, { ...DEFAULT_INPUT });

    const playerSchema = new PlayerSchema();
    playerSchema.id = client.sessionId;
    playerSchema.name = playerName;
    playerSchema.color = PLAYER_COLORS[colorIndex];
    playerSchema.x = spawn.x;
    playerSchema.y = spawn.y;
    playerSchema.z = spawn.z;

    this.state.players.set(client.sessionId, playerSchema);

    client.send(NETWORK_MESSAGES.WELCOME, {
      playerId: client.sessionId,
      arenaId: TEST_ARENA_CONFIG.id,
      tickRate: SIMULATION_CONFIG.TICK_RATE,
    });
  }

  public onLeave(client: Client): void {
    this.physics.removePlayer(client.sessionId);
    this.latestInputs.delete(client.sessionId);
    this.state.players.delete(client.sessionId);
  }

  public onDispose(): void {
    if (this.tickIntervalId) {
      clearInterval(this.tickIntervalId);
      this.tickIntervalId = undefined;
    }
  }

  private fixedUpdateLoop(): void {
    const now = performance.now();
    const frameDt = Math.min((now - this.lastTickTime) / 1000, 0.1);
    this.lastTickTime = now;

    this.accumulator += frameDt;
    const fixedDt = SIMULATION_CONFIG.FIXED_DT;

    while (this.accumulator >= fixedDt) {
      this.stepSimulation(fixedDt);
      this.accumulator -= fixedDt;
    }
  }

  private stepSimulation(dt: number): void {
    this.state.serverTick += 1;

    for (const [playerId, input] of this.latestInputs) {
      this.physics.applyPlayerInput(playerId, input, dt);
    }

    this.physics.step();

    this.state.players.forEach((playerSchema: PlayerSchema, playerId: string) => {
      const handle = this.physics.getPlayer(playerId);
      if (!handle) return;

      const pos = handle.rigidBody.translation();
      const vel = handle.rigidBody.linvel();

      // In M1 test arena, respawn player if they fall off the platform
      if (pos.y < TEST_ARENA_CONFIG.eliminationY) {
        const spawn = TEST_ARENA_CONFIG.spawnPoints[0];
        this.physics.respawnPlayer(playerId, spawn);
        playerSchema.x = spawn.x;
        playerSchema.y = spawn.y;
        playerSchema.z = spawn.z;
        playerSchema.vx = 0;
        playerSchema.vy = 0;
        playerSchema.vz = 0;
        playerSchema.state = "idle";
        playerSchema.grounded = false;
        return;
      }

      playerSchema.x = pos.x;
      playerSchema.y = pos.y;
      playerSchema.z = pos.z;
      playerSchema.vx = vel.x;
      playerSchema.vy = vel.y;
      playerSchema.vz = vel.z;
      playerSchema.yaw = handle.yaw;
      playerSchema.state = handle.state;
      playerSchema.grounded = handle.grounded;

      const lastInput = this.latestInputs.get(playerId);
      if (lastInput) {
        playerSchema.lastProcessedInputSeq = lastInput.seq;
      }
    });
  }

  private validateInput(raw: unknown): PlayerInput | null {
    if (!raw || typeof raw !== "object") return null;
    const obj = raw as Record<string, unknown>;

    const num = (val: unknown, fallback = 0): number =>
      typeof val === "number" && Number.isFinite(val) ? val : fallback;
    const bool = (val: unknown): boolean => val === true;

    return {
      seq: Math.max(0, Math.floor(num(obj.seq))),
      timestamp: num(obj.timestamp),
      moveX: Math.max(-1, Math.min(1, num(obj.moveX))),
      moveZ: Math.max(-1, Math.min(1, num(obj.moveZ))),
      yaw: num(obj.yaw),
      jump: bool(obj.jump),
      sprint: bool(obj.sprint),
      punch: bool(obj.punch),
      grab: bool(obj.grab),
      interact: bool(obj.interact),
    };
  }
}
