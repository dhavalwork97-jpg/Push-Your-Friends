import type { PlayerInput } from "@pyf/shared";

export class InputController {
  private keys = new Set<string>();
  private seq = 0;

  public cameraYaw = 0;
  public cameraPitch = 0.42;

  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Mobile state
  private mobileMoveX = 0;
  private mobileMoveZ = 0;
  private mobileJump = false;
  private mobileSprint = false;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.bindDesktopEvents();
    this.bindMobileEvents();
  }

  private bindDesktopEvents(): void {
    window.addEventListener("keydown", (e) => {
      this.keys.add(e.code);
    });
    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener("blur", () => {
      this.keys.clear();
    });

    this.canvas.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse") {
        this.isDragging = true;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
      }
    });

    window.addEventListener("pointermove", (e) => {
      if (!this.isDragging || e.pointerType !== "mouse") return;
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;

      this.cameraYaw -= dx * 0.006;
      this.cameraPitch = Math.max(0.15, Math.min(1.1, this.cameraPitch + dy * 0.005));
    });

    window.addEventListener("pointerup", () => {
      this.isDragging = false;
    });
  }

  private bindMobileEvents(): void {
    const isTouchDevice =
      "ontouchstart" in window || navigator.maxTouchPoints > 0;
    const mobileControls = document.getElementById("mobile-controls");
    if (isTouchDevice && mobileControls) {
      mobileControls.classList.remove("hidden");
    }

    const joystickZone = document.getElementById("joystick-zone");
    const joystickKnob = document.getElementById("joystick-knob");
    const btnJump = document.getElementById("btn-jump");
    const btnSprint = document.getElementById("btn-sprint");

    if (joystickZone && joystickKnob) {
      let activeTouchId: number | null = null;
      const maxRadius = 42;

      const updateStick = (clientX: number, clientY: number) => {
        const rect = joystickZone.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        let dx = clientX - cx;
        let dy = clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxRadius) {
          dx = (dx / dist) * maxRadius;
          dy = (dy / dist) * maxRadius;
        }
        joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
        this.mobileMoveX = dx / maxRadius;
        this.mobileMoveZ = dy / maxRadius;
      };

      const resetStick = () => {
        activeTouchId = null;
        joystickKnob.style.transform = "translate(0px, 0px)";
        this.mobileMoveX = 0;
        this.mobileMoveZ = 0;
      };

      joystickZone.addEventListener("touchstart", (e) => {
        e.preventDefault();
        const t = e.changedTouches[0];
        activeTouchId = t.identifier;
        updateStick(t.clientX, t.clientY);
      });

      joystickZone.addEventListener("touchmove", (e) => {
        e.preventDefault();
        for (const t of Array.from(e.changedTouches)) {
          if (t.identifier === activeTouchId) {
            updateStick(t.clientX, t.clientY);
          }
        }
      });

      joystickZone.addEventListener("touchend", resetStick);
      joystickZone.addEventListener("touchcancel", resetStick);
    }

    if (btnJump) {
      btnJump.addEventListener("touchstart", (e) => {
        e.preventDefault();
        this.mobileJump = true;
      });
      btnJump.addEventListener("touchend", () => {
        this.mobileJump = false;
      });
    }

    if (btnSprint) {
      btnSprint.addEventListener("touchstart", (e) => {
        e.preventDefault();
        this.mobileSprint = true;
      });
      btnSprint.addEventListener("touchend", () => {
        this.mobileSprint = false;
      });
    }
  }

  public sampleInput(): PlayerInput {
    let moveX = this.mobileMoveX;
    let moveZ = this.mobileMoveZ;

    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) moveX -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) moveX += 1;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) moveZ -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) moveZ += 1;

    moveX = Math.max(-1, Math.min(1, moveX));
    moveZ = Math.max(-1, Math.min(1, moveZ));

    const jump = this.keys.has("Space") || this.mobileJump;
    const sprint =
      this.keys.has("ShiftLeft") ||
      this.keys.has("ShiftRight") ||
      this.mobileSprint;

    this.seq += 1;
    return {
      seq: this.seq,
      timestamp: Date.now(),
      moveX,
      moveZ,
      yaw: this.cameraYaw,
      jump,
      sprint,
      punch: false,
      grab: false,
      interact: false,
    };
  }
}
