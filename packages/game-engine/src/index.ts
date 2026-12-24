import RAPIER from "@dimforge/rapier3d-compat";
import {
  type ArenaDef,
  CHARACTER_CONFIG,
  PHYSICS_CONFIG,
  SIMULATION_CONFIG,
} from "@pyf/game-config";
import type { CharacterState, PlayerInput, Vec3 } from "@pyf/shared";

let rapierInitialized = false;

export async function initPhysics(): Promise<void> {
  if (!rapierInitialized) {
    await RAPIER.init();
    rapierInitialized = true;
  }
}

export interface PlayerBodyHandle {
  id: string;
  rigidBody: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  yaw: number;
  grounded: boolean;
  state: CharacterState;
  lastJumpPressed: boolean;
}

export class PhysicsWorld {
  public readonly world: RAPIER.World;
  private readonly players = new Map<string, PlayerBodyHandle>();

  constructor(arena: ArenaDef) {
    if (!rapierInitialized) {
      throw new Error("Call initPhysics() before constructing PhysicsWorld");
    }

    this.world = new RAPIER.World(PHYSICS_CONFIG.GRAVITY);
    this.world.timestep = SIMULATION_CONFIG.FIXED_DT;

    this.buildArenaColliders(arena);
  }

  private buildArenaColliders(arena: ArenaDef): void {
    for (const platform of arena.platforms) {
      const bodyDesc = RAPIER.RigidBodyDesc.fixed().setTranslation(
        platform.position.x,
        platform.position.y,
        platform.position.z
      );
      const body = this.world.createRigidBody(bodyDesc);

      const colliderDesc = RAPIER.ColliderDesc.cuboid(
        platform.halfExtents.x,
        platform.halfExtents.y,
        platform.halfExtents.z
      )
        .setFriction(0.8)
        .setRestitution(0.05);

      this.world.createCollider(colliderDesc, body);
    }
  }

  public addPlayer(id: string, spawn: Vec3): PlayerBodyHandle {
    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(spawn.x, spawn.y, spawn.z)
      .setLinearDamping(0.35)
      .setAngularDamping(1.0)
      .lockRotations();

    const rigidBody = this.world.createRigidBody(bodyDesc);

    const colliderDesc = RAPIER.ColliderDesc.capsule(
      CHARACTER_CONFIG.CAPSULE_HALF_HEIGHT,
      CHARACTER_CONFIG.CAPSULE_RADIUS
    )
      .setMass(CHARACTER_CONFIG.MASS)
      .setFriction(0.0)
      .setRestitution(0.0);

    const collider = this.world.createCollider(colliderDesc, rigidBody);

    const handle: PlayerBodyHandle = {
      id,
      rigidBody,
      collider,
      yaw: 0,
      grounded: false,
      state: "idle",
      lastJumpPressed: false,
    };

    this.players.set(id, handle);
    return handle;
  }

  public removePlayer(id: string): void {
    const handle = this.players.get(id);
    if (!handle) return;
    this.world.removeRigidBody(handle.rigidBody);
    this.players.delete(id);
  }

  public getPlayer(id: string): PlayerBodyHandle | undefined {
    return this.players.get(id);
  }

  public respawnPlayer(id: string, spawn: Vec3): void {
    const handle = this.players.get(id);
    if (!handle) return;
    handle.rigidBody.setTranslation(spawn, true);
    handle.rigidBody.setLinvel({ x: 0, y: 0, z: 0 }, true);
    handle.rigidBody.setAngvel({ x: 0, y: 0, z: 0 }, true);
    handle.state = "idle";
    handle.grounded = false;
  }

  public applyPlayerInput(id: string, input: PlayerInput, dt: number): void {
    const handle = this.players.get(id);
    if (!handle) return;

    const { rigidBody } = handle;
    const pos = rigidBody.translation();
    const vel = rigidBody.linvel();

    // Ground check via downward raycast from just above bottom of capsule
    const capsuleBottomOffset =
      CHARACTER_CONFIG.CAPSULE_HALF_HEIGHT + CHARACTER_CONFIG.CAPSULE_RADIUS;
    const rayOrigin = { x: pos.x, y: pos.y - capsuleBottomOffset + 0.08, z: pos.z };
    const ray = new RAPIER.Ray(rayOrigin, { x: 0, y: -1, z: 0 });
    const hit = this.world.castRay(
      ray,
      CHARACTER_CONFIG.GROUND_CHECK_DISTANCE + 0.08,
      true,
      undefined,
      undefined,
      handle.collider
    );
    handle.grounded = hit !== null && vel.y <= 1.5;

    // Normalize horizontal input
    let moveX = Math.max(-1, Math.min(1, input.moveX));
    let moveZ = Math.max(-1, Math.min(1, input.moveZ));
    const mag = Math.hypot(moveX, moveZ);
    if (mag > 1) {
      moveX /= mag;
      moveZ /= mag;
    }

    // Rotate movement vector by camera yaw
    const sinYaw = Math.sin(input.yaw);
    const cosYaw = Math.cos(input.yaw);
    const worldDirX = moveX * cosYaw + moveZ * sinYaw;
    const worldDirZ = -moveX * sinYaw + moveZ * cosYaw;

    const maxSpeed = input.sprint
      ? CHARACTER_CONFIG.SPRINT_SPEED
      : CHARACTER_CONFIG.WALK_SPEED;

    const targetVx = worldDirX * maxSpeed;
    const targetVz = worldDirZ * maxSpeed;

    const accel = handle.grounded
      ? mag > 0.05
        ? CHARACTER_CONFIG.GROUND_ACCELERATION
        : CHARACTER_CONFIG.GROUND_DECELERATION
      : CHARACTER_CONFIG.AIR_ACCELERATION;

    const nextVx = moveTowards(vel.x, targetVx, accel * dt);
    const nextVz = moveTowards(vel.z, targetVz, accel * dt);

    let nextVy = vel.y;
    const jumpJustPressed = input.jump && !handle.lastJumpPressed;
    handle.lastJumpPressed = input.jump;

    if (jumpJustPressed && handle.grounded) {
      nextVy = CHARACTER_CONFIG.JUMP_IMPULSE;
      handle.grounded = false;
    }

    rigidBody.setLinvel({ x: nextVx, y: nextVy, z: nextVz }, true);

    // Smoothly turn character toward movement direction
    const horizSpeed = Math.hypot(nextVx, nextVz);
    if (mag > 0.08 && horizSpeed > 0.3) {
      const targetYaw = Math.atan2(worldDirX, worldDirZ);
      handle.yaw = lerpAngle(handle.yaw, targetYaw, Math.min(1, CHARACTER_CONFIG.TURN_SPEED * dt));
    }

    // Update character state
    if (!handle.grounded) {
      handle.state = nextVy > 0.5 ? "jumping" : "falling";
    } else if (horizSpeed > CHARACTER_CONFIG.WALK_SPEED * 1.05) {
      handle.state = "running";
    } else if (horizSpeed > 0.4) {
      handle.state = "walking";
    } else {
      handle.state = "idle";
    }
  }

  public step(): void {
    this.world.step();
  }
}

function moveTowards(current: number, target: number, maxDelta: number): number {
  if (Math.abs(target - current) <= maxDelta) {
    return target;
  }
  return current + Math.sign(target - current) * maxDelta;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export { RAPIER };
