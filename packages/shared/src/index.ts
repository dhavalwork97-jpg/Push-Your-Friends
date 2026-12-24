export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Quat {
  x: number;
  y: number;
  z: number;
  w: number;
}

export type CharacterState =
  | "idle"
  | "walking"
  | "running"
  | "jumping"
  | "punching"
  | "grabbing"
  | "holding"
  | "carrying"
  | "throwing"
  | "stumbling"
  | "stunned"
  | "falling"
  | "hanging"
  | "climbing"
  | "getting_up"
  | "victory"
  | "defeat";

export interface PlayerInput {
  seq: number;
  timestamp: number;
  moveX: number; // -1..1
  moveZ: number; // -1..1
  yaw: number; // camera/facing yaw in radians
  jump: boolean;
  sprint: boolean;
  punch: boolean;
  grab: boolean;
  interact: boolean;
}

export interface PlayerSnapshot {
  id: string;
  name: string;
  color: string;
  position: Vec3;
  velocity: Vec3;
  yaw: number;
  state: CharacterState;
  grounded: boolean;
  eliminated: boolean;
  lastProcessedInputSeq: number;
}

export const NETWORK_MESSAGES = {
  PLAYER_INPUT: "player_input",
  ROOM_INFO: "room_info",
  WELCOME: "welcome",
} as const;
