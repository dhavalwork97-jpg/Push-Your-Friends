import type { Vec3 } from "@pyf/shared";

export const SIMULATION_CONFIG = {
  /** Authoritative server physics tick rate (Hz) */
  TICK_RATE: 60,
  FIXED_DT: 1 / 60,
  /** Network snapshot broadcast rate (Hz) */
  SNAPSHOT_RATE: 20,
  MAX_PLAYERS_PER_ROOM: 8,
  MIN_PLAYERS_TO_START: 2,
} as const;

export const PHYSICS_CONFIG = {
  GRAVITY: { x: 0, y: -26, z: 0 } as Vec3,
  ELIMINATION_Y: -14,
} as const;

export const CHARACTER_CONFIG = {
  CAPSULE_HALF_HEIGHT: 0.45,
  CAPSULE_RADIUS: 0.4,
  MASS: 70,
  WALK_SPEED: 7.5,
  SPRINT_SPEED: 11.2,
  GROUND_ACCELERATION: 54,
  GROUND_DECELERATION: 44,
  AIR_ACCELERATION: 20,
  JUMP_IMPULSE: 10.5,
  TURN_SPEED: 14,
  GROUND_CHECK_DISTANCE: 0.14,
  COYOTE_TIME: 0.12,
  STUMBLE_THRESHOLD_SPEED: 4.5,
  STUN_THRESHOLD_SPEED: 9.5,
  STUMBLE_DURATION: 0.45,
  STUN_DURATION: 0.85,
  GETTING_UP_DURATION: 0.35,
  RECOVERY_IMMUNITY_DURATION: 0.6,
  MAX_KNOCKBACK_SPEED: 24,
  KNOCKBACK_DIMINISHING_FACTOR: 0.55,
  STUMBLE_CONTROL_FACTOR: 0.35,
  HARD_LANDING_SPEED: 16,
} as const;

export const PLAYER_COLORS = [
  "#FF4D6D", // Coral Pink
  "#38BDF8", // Sky Blue
  "#FACC15", // Sunny Yellow
  "#4ADE80", // Mint Green
  "#A855F7", // Vivid Purple
  "#FB923C", // Tangerine
  "#2DD4BF", // Teal
  "#F472B6", // Bubblegum
] as const;

export interface PlatformDef {
  id: string;
  position: Vec3;
  halfExtents: Vec3;
  color: string;
  accentColor?: string;
}

export interface ArenaDef {
  id: string;
  name: string;
  eliminationY: number;
  spawnPoints: Vec3[];
  platforms: PlatformDef[];
}

export const TEST_ARENA_CONFIG: ArenaDef = {
  id: "test_arena",
  name: "Test Arena",
  eliminationY: -14,
  spawnPoints: [
    { x: 0, y: 2.2, z: -5 },
    { x: 3.5, y: 2.2, z: -3.5 },
    { x: 5, y: 2.2, z: 0 },
    { x: 3.5, y: 2.2, z: 3.5 },
    { x: 0, y: 2.2, z: 5 },
    { x: -3.5, y: 2.2, z: 3.5 },
    { x: -5, y: 2.2, z: 0 },
    { x: -3.5, y: 2.2, z: -3.5 },
  ],
  platforms: [
    {
      id: "main_platform",
      position: { x: 0, y: -0.5, z: 0 },
      halfExtents: { x: 10, y: 0.5, z: 10 },
      color: "#4ADE80",
      accentColor: "#92400E",
    },
    {
      id: "north_step",
      position: { x: 0, y: 0.4, z: -13.5 },
      halfExtents: { x: 3.5, y: 0.45, z: 2.5 },
      color: "#38BDF8",
      accentColor: "#1E3A8A",
    },
    {
      id: "east_step",
      position: { x: 13.5, y: 0.9, z: 0 },
      halfExtents: { x: 2.5, y: 0.45, z: 3.5 },
      color: "#FACC15",
      accentColor: "#854D0E",
    },
    {
      id: "center_block",
      position: { x: -4, y: 0.6, z: 4 },
      halfExtents: { x: 1.5, y: 0.6, z: 1.5 },
      color: "#FB923C",
      accentColor: "#9A3412",
    },
  ],
};
