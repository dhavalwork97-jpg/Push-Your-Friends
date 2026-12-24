import * as THREE from "three";
import { Client, getStateCallbacks, type Room } from "@colyseus/sdk";
import { TEST_ARENA_CONFIG } from "@pyf/game-config";
import { type CharacterState, NETWORK_MESSAGES } from "@pyf/shared";
import { buildArenaScene } from "./ArenaRenderer.js";
import { CharacterMesh } from "./CharacterMesh.js";
import { InputController } from "./InputController.js";

interface RemotePlayerState {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  state: CharacterState;
  grounded: boolean;
}

interface BrawlerClientState {
  arenaId: string;
  serverTick: number;
  players: Map<string, RemotePlayerState>;
}

interface VisualPlayer {
  mesh: CharacterMesh;
  targetPos: THREE.Vector3;
  targetYaw: number;
  state: CharacterState;
  speed: number;
}

export class GameClient {
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly input: InputController;
  private readonly players = new Map<string, VisualPlayer>();

  private room: Room<BrawlerClientState> | null = null;
  private localPlayerId: string | null = null;
  private lastFrameTime = performance.now();
  private lastInputSendTime = 0;
  private animFrameId = 0;

  private readonly cameraTarget = new THREE.Vector3(0, 1.5, 0);

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly onStatusChange: (status: "connecting" | "connected" | "error", text: string) => void,
    private readonly onHudUpdate: (playerCount: number, stateText: string) => void
  ) {
    this.camera = new THREE.PerspectiveCamera(
      58,
      window.innerWidth / window.innerHeight,
      0.1,
      200
    );
    this.camera.position.set(0, 7, 12);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    buildArenaScene(this.scene, TEST_ARENA_CONFIG);
    this.input = new InputController(this.canvas);

    window.addEventListener("resize", this.handleResize);
    this.startRenderLoop();
  }

  public async connect(serverUrl: string, playerName: string): Promise<void> {
    this.onStatusChange("connecting", "Connecting...");
    const client = new Client(serverUrl);
    const room = await client.joinOrCreate<BrawlerClientState>("brawler", {
      name: playerName,
    });

    this.room = room;
    this.localPlayerId = room.sessionId;
    this.onStatusChange("connected", `Connected (${room.roomId})`);

    room.onMessage(NETWORK_MESSAGES.WELCOME, (data: { playerId: string }) => {
      this.localPlayerId = data.playerId;
    });

    const $ = getStateCallbacks(room);

    $(room.state).players.onAdd((player, sessionId) => {
      const isLocal = sessionId === this.localPlayerId;
      const charMesh = new CharacterMesh(player.name, player.color, isLocal);
      charMesh.root.position.set(player.x, player.y, player.z);
      this.scene.add(charMesh.root);

      const visual: VisualPlayer = {
        mesh: charMesh,
        targetPos: new THREE.Vector3(player.x, player.y, player.z),
        targetYaw: player.yaw,
        state: player.state,
        speed: 0,
      };
      this.players.set(sessionId, visual);

      $(player).onChange(() => {
        visual.targetPos.set(player.x, player.y, player.z);
        visual.targetYaw = player.yaw;
        visual.state = player.state;
        visual.speed = Math.hypot(player.vx, player.vz);
      });

      this.updateHud();
    });

    $(room.state).players.onRemove((_player, sessionId) => {
      const visual = this.players.get(sessionId);
      if (visual) {
        this.scene.remove(visual.mesh.root);
        this.players.delete(sessionId);
      }
      this.updateHud();
    });

    room.onLeave(() => {
      this.onStatusChange("error", "Disconnected");
    });
  }

  private updateHud(): void {
    const local = this.localPlayerId ? this.players.get(this.localPlayerId) : undefined;
    this.onHudUpdate(this.players.size, local?.state ?? "idle");
  }

  private handleResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  private startRenderLoop(): void {
    const tick = (now: number) => {
      this.animFrameId = requestAnimationFrame(tick);
      const dt = Math.min((now - this.lastFrameTime) / 1000, 0.05);
      this.lastFrameTime = now;

      // Send input to authoritative server at ~30Hz
      if (this.room && now - this.lastInputSendTime >= 33) {
        this.lastInputSendTime = now;
        const sampled = this.input.sampleInput();
        this.room.send(NETWORK_MESSAGES.PLAYER_INPUT, sampled);
      }

      // Smoothly interpolate all players toward latest authoritative snapshot
      const interpAlpha = Math.min(1, dt * 18);
      for (const [id, visual] of this.players) {
        const prevPos = visual.mesh.root.position;
        // Snap if teleported (e.g. respawn)
        if (prevPos.distanceTo(visual.targetPos) > 6) {
          prevPos.copy(visual.targetPos);
        } else {
          prevPos.lerp(visual.targetPos, interpAlpha);
        }

        visual.mesh.root.rotation.y = lerpAngle(
          visual.mesh.root.rotation.y,
          visual.targetYaw,
          Math.min(1, dt * 16)
        );
        visual.mesh.updateAnimation(dt, visual.state, visual.speed);

        if (id === this.localPlayerId) {
          this.onHudUpdate(this.players.size, visual.state);
        }
      }

      this.updateCamera(dt);
      this.renderer.render(this.scene, this.camera);
    };

    this.animFrameId = requestAnimationFrame(tick);
  }

  private updateCamera(dt: number): void {
    const local = this.localPlayerId ? this.players.get(this.localPlayerId) : undefined;
    if (local) {
      const desiredTarget = local.mesh.root.position.clone().add(new THREE.Vector3(0, 0.9, 0));
      this.cameraTarget.lerp(desiredTarget, Math.min(1, dt * 12));
    }

    const distance = 9.5;
    const horizDist = Math.cos(this.input.cameraPitch) * distance;
    const vertDist = Math.sin(this.input.cameraPitch) * distance;

    const camX = this.cameraTarget.x + Math.sin(this.input.cameraYaw) * horizDist;
    const camY = Math.max(1.2, this.cameraTarget.y + vertDist);
    const camZ = this.cameraTarget.z + Math.cos(this.input.cameraYaw) * horizDist;

    this.camera.position.lerp(new THREE.Vector3(camX, camY, camZ), Math.min(1, dt * 14));
    this.camera.lookAt(this.cameraTarget);
  }

  public dispose(): void {
    cancelAnimationFrame(this.animFrameId);
    window.removeEventListener("resize", this.handleResize);
    this.room?.leave();
    this.renderer.dispose();
  }
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}
