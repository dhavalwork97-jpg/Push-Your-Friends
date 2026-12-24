import * as THREE from "three";
import type { CharacterState } from "@pyf/shared";

export class CharacterMesh {
  public readonly root = new THREE.Group();
  private readonly bodyGroup = new THREE.Group();
  private readonly leftArm: THREE.Mesh;
  private readonly rightArm: THREE.Mesh;
  private readonly leftLeg: THREE.Mesh;
  private readonly rightLeg: THREE.Mesh;
  private animTime = Math.random() * 10;

  constructor(name: string, colorHex: string, isLocal: boolean) {
    const primaryMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(colorHex),
      roughness: 0.45,
      metalness: 0.05,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.6,
    });
    const whiteMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.3,
    });

    // Torso (rounded bean)
    const torsoGeo = new THREE.CapsuleGeometry(0.36, 0.42, 8, 16);
    const torso = new THREE.Mesh(torsoGeo, primaryMat);
    torso.position.y = 0.08;
    torso.castShadow = true;
    torso.receiveShadow = true;
    this.bodyGroup.add(torso);

    // Head
    const headGeo = new THREE.SphereGeometry(0.31, 16, 14);
    const head = new THREE.Mesh(headGeo, primaryMat);
    head.position.y = 0.62;
    head.castShadow = true;
    this.bodyGroup.add(head);

    // Googly cartoon eyes facing +Z
    const eyeGeo = new THREE.SphereGeometry(0.085, 10, 10);
    const pupilGeo = new THREE.SphereGeometry(0.045, 8, 8);

    const leftEye = new THREE.Mesh(eyeGeo, whiteMat);
    leftEye.position.set(-0.11, 0.67, 0.25);
    const leftPupil = new THREE.Mesh(pupilGeo, darkMat);
    leftPupil.position.set(0, 0, 0.055);
    leftEye.add(leftPupil);
    this.bodyGroup.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeo, whiteMat);
    rightEye.position.set(0.11, 0.67, 0.25);
    const rightPupil = new THREE.Mesh(pupilGeo, darkMat);
    rightPupil.position.set(0, 0, 0.055);
    rightEye.add(rightPupil);
    this.bodyGroup.add(rightEye);

    // Stubby arms
    const armGeo = new THREE.CapsuleGeometry(0.1, 0.28, 6, 10);
    this.leftArm = new THREE.Mesh(armGeo, primaryMat);
    this.leftArm.position.set(-0.44, 0.16, 0);
    this.leftArm.rotation.z = 0.35;
    this.leftArm.castShadow = true;
    this.bodyGroup.add(this.leftArm);

    this.rightArm = new THREE.Mesh(armGeo, primaryMat);
    this.rightArm.position.set(0.44, 0.16, 0);
    this.rightArm.rotation.z = -0.35;
    this.rightArm.castShadow = true;
    this.bodyGroup.add(this.rightArm);

    // Stubby legs
    const legGeo = new THREE.CapsuleGeometry(0.11, 0.22, 6, 10);
    this.leftLeg = new THREE.Mesh(legGeo, darkMat);
    this.leftLeg.position.set(-0.16, -0.52, 0);
    this.leftLeg.castShadow = true;
    this.bodyGroup.add(this.leftLeg);

    this.rightLeg = new THREE.Mesh(legGeo, darkMat);
    this.rightLeg.position.set(0.16, -0.52, 0);
    this.rightLeg.castShadow = true;
    this.bodyGroup.add(this.rightLeg);

    this.root.add(this.bodyGroup);

    // Ground shadow ring for local player clarity
    if (isLocal) {
      const ringGeo = new THREE.RingGeometry(0.45, 0.56, 24);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.75,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = -0.78;
      this.root.add(ring);
    }

    // Floating name label
    const label = createNameSprite(name, isLocal ? "#facc15" : "#ffffff");
    label.position.y = 1.25;
    this.root.add(label);
  }

  public updateAnimation(dt: number, state: CharacterState, speed: number): void {
    this.animTime += dt * (state === "running" ? 14 : state === "walking" ? 9 : 3);

    let targetScaleY = 1;
    let targetScaleXZ = 1;
    let wobbleZ = 0;

    if (state === "walking" || state === "running") {
      const swing = Math.sin(this.animTime) * (state === "running" ? 0.85 : 0.55);
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      this.leftArm.rotation.x = -swing * 0.8;
      this.rightArm.rotation.x = swing * 0.8;
      this.bodyGroup.position.y = Math.abs(Math.sin(this.animTime)) * 0.08;
      wobbleZ = Math.cos(this.animTime) * (state === "running" ? 0.09 : 0.05);
      targetScaleY = 1 + Math.sin(this.animTime * 2) * 0.04;
      targetScaleXZ = 1 - Math.sin(this.animTime * 2) * 0.025;
    } else if (state === "jumping") {
      this.leftLeg.rotation.x = 0.45;
      this.rightLeg.rotation.x = -0.35;
      this.leftArm.rotation.x = -0.9;
      this.rightArm.rotation.x = -0.9;
      this.bodyGroup.position.y = 0;
      targetScaleY = 1.14;
      targetScaleXZ = 0.91;
    } else if (state === "falling") {
      this.leftLeg.rotation.x = Math.sin(this.animTime * 3) * 0.3;
      this.rightLeg.rotation.x = -Math.sin(this.animTime * 3) * 0.3;
      this.leftArm.rotation.z = 1.1 + Math.sin(this.animTime * 4) * 0.25;
      this.rightArm.rotation.z = -1.1 - Math.sin(this.animTime * 4) * 0.25;
      this.bodyGroup.position.y = 0;
      targetScaleY = 1.08;
      targetScaleXZ = 0.94;
    } else if (state === "stumbling") {
      this.leftLeg.rotation.x = Math.sin(this.animTime * 2.5) * 0.65;
      this.rightLeg.rotation.x = -Math.sin(this.animTime * 2.5) * 0.65;
      this.leftArm.rotation.z = 1.3 + Math.sin(this.animTime * 3) * 0.4;
      this.rightArm.rotation.z = -1.3 - Math.sin(this.animTime * 3) * 0.4;
      this.bodyGroup.position.y = Math.abs(Math.sin(this.animTime * 2)) * 0.06;
      wobbleZ = Math.sin(this.animTime * 2.2) * 0.28;
      targetScaleY = 0.94;
      targetScaleXZ = 1.05;
    } else if (state === "stunned") {
      this.leftLeg.rotation.x = 0.4;
      this.rightLeg.rotation.x = -0.3;
      this.leftArm.rotation.z = 1.6;
      this.rightArm.rotation.z = -1.6;
      this.bodyGroup.position.y = -0.35;
      this.bodyGroup.rotation.x = -1.15;
      wobbleZ = Math.sin(this.animTime * 4) * 0.2;
      targetScaleY = 0.9;
      targetScaleXZ = 1.08;
    } else if (state === "getting_up") {
      this.leftLeg.rotation.x *= 0.7;
      this.rightLeg.rotation.x *= 0.7;
      this.leftArm.rotation.z = 0.6;
      this.rightArm.rotation.z = -0.6;
      this.bodyGroup.position.y = 0.08;
      targetScaleY = 1.15;
      targetScaleXZ = 0.9;
    } else {
      // Idle gentle bounce
      this.leftLeg.rotation.x *= 0.85;
      this.rightLeg.rotation.x *= 0.85;
      this.leftArm.rotation.x *= 0.85;
      this.rightArm.rotation.x *= 0.85;
      this.leftArm.rotation.z = 0.35;
      this.rightArm.rotation.z = -0.35;
      this.bodyGroup.position.y = Math.sin(this.animTime) * 0.02;
      targetScaleY = 1 + Math.sin(this.animTime) * 0.025;
      targetScaleXZ = 1 - Math.sin(this.animTime) * 0.015;
    }

    // Subtle forward lean proportional to speed (except when stunned on ground)
    if (state !== "stunned") {
      const forwardLean = Math.min(0.18, speed * 0.015);
      this.bodyGroup.rotation.x = THREE.MathUtils.lerp(this.bodyGroup.rotation.x, forwardLean, 0.2);
    }
    this.bodyGroup.rotation.z = THREE.MathUtils.lerp(this.bodyGroup.rotation.z, wobbleZ, 0.2);
    this.bodyGroup.scale.y = THREE.MathUtils.lerp(this.bodyGroup.scale.y, targetScaleY, 0.25);
    this.bodyGroup.scale.x = THREE.MathUtils.lerp(this.bodyGroup.scale.x, targetScaleXZ, 0.25);
    this.bodyGroup.scale.z = THREE.MathUtils.lerp(this.bodyGroup.scale.z, targetScaleXZ, 0.25);
  }
}

function createNameSprite(text: string, color: string): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.font = "bold 28px Inter, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
    ctx.beginPath();
    ctx.roundRect(18, 12, 220, 40, 14);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.fillText(text, 128, 33);
  }

  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(1.8, 0.45, 1);
  return sprite;
}
