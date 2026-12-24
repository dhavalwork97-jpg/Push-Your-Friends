import test from "node:test";
import assert from "node:assert/strict";
import { CHARACTER_CONFIG, SIMULATION_CONFIG, TEST_ARENA_CONFIG } from "@pyf/game-config";
import type { PlayerInput } from "@pyf/shared";
import { initPhysics, PhysicsWorld } from "./index.js";

const IDLE_INPUT: PlayerInput = {
  seq: 1,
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

function stepTicks(world: PhysicsWorld, playerIds: string[], ticks: number, input = IDLE_INPUT): void {
  const dt = SIMULATION_CONFIG.FIXED_DT;
  for (let i = 0; i < ticks; i++) {
    for (const id of playerIds) {
      world.applyPlayerInput(id, { ...input, seq: i + 1 }, dt);
    }
    world.step();
  }
}

test("M2 Physics: player settles on ground, moves, and jumps", async () => {
  await initPhysics();
  const world = new PhysicsWorld(TEST_ARENA_CONFIG);
  const p = world.addPlayer("p1", { x: 0, y: 1.5, z: 0 });

  // Settle onto platform (~0.6s)
  stepTicks(world, ["p1"], 40);
  assert.equal(p.grounded, true);
  assert.equal(p.state, "idle");

  // Walk forward
  stepTicks(world, ["p1"], 20, { ...IDLE_INPUT, moveZ: -1 });
  assert.equal(p.state, "walking");
  assert.ok(p.rigidBody.translation().z < -1.0);

  // Jump
  stepTicks(world, ["p1"], 3, { ...IDLE_INPUT, jump: true });
  assert.equal(p.state, "jumping");
  assert.ok(p.rigidBody.linvel().y > 5.0);
});

test("M2 Physics: moderate knockback triggers stumbling and recovers to idle", async () => {
  await initPhysics();
  const world = new PhysicsWorld(TEST_ARENA_CONFIG);
  const p = world.addPlayer("p1", { x: 0, y: 1.5, z: 0 });
  stepTicks(world, ["p1"], 40);

  world.applyKnockback("p1", { x: 6, y: 1.5, z: 0 });
  stepTicks(world, ["p1"], 1);
  assert.equal(p.state, "stumbling");

  // After STUMBLE_DURATION (~0.45s -> 35 ticks), should recover
  stepTicks(world, ["p1"], 35);
  assert.notEqual(p.state, "stumbling");
});

test("M2 Physics: heavy knockback triggers stun -> getting_up -> recovery immunity (no stun-lock)", async () => {
  await initPhysics();
  const world = new PhysicsWorld(TEST_ARENA_CONFIG);
  const p = world.addPlayer("p1", { x: 0, y: 1.5, z: 0 });
  stepTicks(world, ["p1"], 40);

  // Heavy hit
  world.applyKnockback("p1", { x: 11, y: 2, z: 0 });
  stepTicks(world, ["p1"], 1);
  assert.equal(p.state, "stunned");

  // Advance past STUN_DURATION (0.85s -> 52 ticks) into getting_up
  stepTicks(world, ["p1"], 52);
  assert.equal(p.state, "getting_up");

  // Advance past GETTING_UP_DURATION (0.35s -> 24 ticks)
  stepTicks(world, ["p1"], 24);
  assert.equal(p.state, "idle");

  // Immediate follow-up heavy hit during recoveryImmunityTimer should NOT stun
  assert.ok(p.recoveryImmunityTimer > 0);
  world.applyKnockback("p1", { x: 11, y: 2, z: 0 });
  stepTicks(world, ["p1"], 1);
  assert.notEqual(p.state, "stunned");
});

test("M2 Physics: simultaneous multi-attacker impulses are bounded by MAX_KNOCKBACK_SPEED", async () => {
  await initPhysics();
  const world = new PhysicsWorld(TEST_ARENA_CONFIG);
  const p = world.addPlayer("p1", { x: 0, y: 1.5, z: 0 });
  stepTicks(world, ["p1"], 40);

  // 4 attackers hit simultaneously in the same tick
  world.applyKnockback("p1", { x: 15, y: 2, z: 0 });
  world.applyKnockback("p1", { x: 15, y: 2, z: 0 });
  world.applyKnockback("p1", { x: 15, y: 2, z: 0 });
  world.applyKnockback("p1", { x: 15, y: 2, z: 0 });

  stepTicks(world, ["p1"], 1);
  const vel = p.rigidBody.linvel();
  const speed = Math.hypot(vel.x, vel.y, vel.z);
  assert.ok(
    speed <= CHARACTER_CONFIG.MAX_KNOCKBACK_SPEED + 0.5,
    `Expected speed <= ${CHARACTER_CONFIG.MAX_KNOCKBACK_SPEED}, got ${speed}`
  );
});
