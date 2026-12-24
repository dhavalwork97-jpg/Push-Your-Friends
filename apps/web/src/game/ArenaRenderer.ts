import * as THREE from "three";
import type { ArenaDef } from "@pyf/game-config";

export function buildArenaScene(scene: THREE.Scene, arena: ArenaDef): void {
  // Bright stylized sky background
  scene.background = new THREE.Color("#7dd3fc");
  scene.fog = new THREE.Fog("#bae6fd", 40, 110);

  // Ambient + Hemisphere + Sun Directional Light
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x334155, 0.85);
  hemiLight.position.set(0, 30, 0);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
  dirLight.position.set(18, 28, 14);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  dirLight.shadow.camera.near = 2;
  dirLight.shadow.camera.far = 80;
  const d = 24;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  dirLight.shadow.bias = -0.0005;
  scene.add(dirLight);

  // Build platforms
  for (const platform of arena.platforms) {
    const w = platform.halfExtents.x * 2;
    const h = platform.halfExtents.y * 2;
    const depth = platform.halfExtents.z * 2;

    const group = new THREE.Group();
    group.position.set(platform.position.x, platform.position.y, platform.position.z);

    // Top turf / surface
    const topGeo = new THREE.BoxGeometry(w, h, depth);
    const topMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(platform.color),
      roughness: 0.72,
      metalness: 0.04,
    });
    const mesh = new THREE.Mesh(topGeo, topMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    // Underside island base for visual depth
    if (platform.accentColor) {
      const baseGeo = new THREE.BoxGeometry(w * 0.92, h * 1.4, depth * 0.92);
      const baseMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(platform.accentColor),
        roughness: 0.85,
      });
      const baseMesh = new THREE.Mesh(baseGeo, baseMat);
      baseMesh.position.y = -h * 0.9;
      baseMesh.castShadow = true;
      baseMesh.receiveShadow = true;
      group.add(baseMesh);
    }

    scene.add(group);
  }

  // Subtle grid helper on main platform top for motion clarity
  const grid = new THREE.GridHelper(20, 20, 0x166534, 0x22c55e);
  grid.position.y = 0.01;
  (grid.material as THREE.Material).opacity = 0.22;
  (grid.material as THREE.Material).transparent = true;
  scene.add(grid);

  // Decorative floating clouds
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
  });
  const cloudPositions = [
    [-22, 6, -18],
    [24, 9, -22],
    [-26, 4, 16],
    [22, 7, 20],
    [0, 11, -30],
  ];
  for (const [cx, cy, cz] of cloudPositions) {
    const cloud = new THREE.Group();
    cloud.position.set(cx, cy, cz);
    for (let i = 0; i < 3; i++) {
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(1.8 + (i % 2) * 0.5, 12, 10),
        cloudMat
      );
      puff.position.set((i - 1) * 1.6, i === 1 ? 0.5 : 0, 0);
      puff.scale.set(1.2, 0.75, 1.0);
      cloud.add(puff);
    }
    scene.add(cloud);
  }
}
