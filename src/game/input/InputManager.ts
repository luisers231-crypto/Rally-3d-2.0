import { InputControlsState, InputSettings, SurfaceType } from '../types';

export class InputManager {
  private settings: InputSettings;
  private keysDown = new Set<string>();
  private prevKeysDown = new Set<string>();
  private prevGamepadButtons = new Set<number>();

  // Touch / Virtual controls state
  private touchState = {
    throttle: 0,
    brake: 0,
    steer: 0,
    handbrake: false,
    shiftUpQueued: false,
    shiftDownQueued: false,
    cameraQueued: false,
    resetQueued: false,
  };

  // Gyroscope state
  private gyroSteer = 0;
  private gyroListening = false;

  // Callback when detected device changes
  private onDetectedChange?: (device: InputSettings['detectedDevice']) => void;

  constructor(initialSettings: InputSettings, onDetectedChange?: (d: InputSettings['detectedDevice']) => void) {
    this.settings = initialSettings;
    this.onDetectedChange = onDetectedChange;
    this.bindWindowEvents();
  }

  public updateSettings(next: InputSettings) {
    this.settings = next;
    if ((next.mode === 'touch' || next.detectedDevice === 'touch') && next.touchLayout === 'gyro') {
      this.enableGyro();
    }
  }

  public getSettings(): InputSettings {
    return this.settings;
  }

  private bindWindowEvents() {
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('touchstart', this.handleTouchActivity, { passive: true });
  }

  public dispose() {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('touchstart', this.handleTouchActivity);
    if (this.gyroListening) {
      window.removeEventListener('deviceorientation', this.handleOrientation);
    }
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      const target = e.target as HTMLElement | null;
      if (!target || (target.tagName !== 'INPUT' && target.tagName !== 'SELECT')) {
        e.preventDefault();
      }
    }
    this.keysDown.add(e.code);
    if (this.settings.mode === 'auto' && this.settings.detectedDevice !== 'keyboard') {
      this.settings.detectedDevice = 'keyboard';
      this.onDetectedChange?.('keyboard');
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keysDown.delete(e.code);
  };

  private handleTouchActivity = () => {
    if (this.settings.mode === 'auto' && this.settings.detectedDevice !== 'touch') {
      this.settings.detectedDevice = 'touch';
      this.onDetectedChange?.('touch');
    }
  };

  public enableGyro() {
    if (this.gyroListening) return;
    if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
      window.addEventListener('deviceorientation', this.handleOrientation);
      this.gyroListening = true;
    }
  }

  private handleOrientation = (e: DeviceOrientationEvent) => {
    // Gamma tilt (-90..90) or Beta depending on landscape orientation
    const gamma = e.gamma ?? 0;
    const raw = Math.max(-1, Math.min(1, gamma / 35));
    this.gyroSteer = Math.abs(raw) < 0.06 ? 0 : raw;
  };

  // Called by Touch HUD React components
  public setTouchControls(partial: Partial<typeof this.touchState>) {
    Object.assign(this.touchState, partial);
    if (this.settings.mode === 'auto' && this.settings.detectedDevice !== 'touch') {
      this.settings.detectedDevice = 'touch';
      this.onDetectedChange?.('touch');
    }
  }

  public triggerShiftUp() {
    this.touchState.shiftUpQueued = true;
  }

  public triggerShiftDown() {
    this.touchState.shiftDownQueued = true;
  }

  public triggerCameraCycle() {
    this.touchState.cameraQueued = true;
  }

  public triggerReset() {
    this.touchState.resetQueued = true;
  }

  private wasKeyJustPressed(code: string): boolean {
    return this.keysDown.has(code) && !this.prevKeysDown.has(code);
  }

  public poll(surface: SurfaceType, speedKmh: number, isAirborne: boolean): InputControlsState {
    const kb = this.settings.keyBindings;
    let throttle = 0;
    let brake = 0;
    let clutch = 0;
    let steer = 0;
    let handbrake = false;
    let shiftUpPressed = false;
    let shiftDownPressed = false;
    let cameraPressed = false;
    let resetPressed = false;

    // 1. Keyboard input
    const kbThrottle =
      this.keysDown.has(kb.throttle) || this.keysDown.has('ArrowUp') ? 1 : 0;
    const kbBrake =
      this.keysDown.has(kb.brake) || this.keysDown.has('ArrowDown') ? 1 : 0;
    const kbLeft =
      this.keysDown.has(kb.steerLeft) || this.keysDown.has('ArrowLeft') ? 1 : 0;
    const kbRight =
      this.keysDown.has(kb.steerRight) || this.keysDown.has('ArrowRight') ? 1 : 0;
    const kbSteer = (kbRight - kbLeft) * this.settings.steeringSensitivity;
    const kbHandbrake = this.keysDown.has(kb.handbrake);

    if (this.wasKeyJustPressed(kb.shiftUp)) shiftUpPressed = true;
    if (this.wasKeyJustPressed(kb.shiftDown)) shiftDownPressed = true;
    if (this.wasKeyJustPressed(kb.camera)) cameraPressed = true;
    if (this.wasKeyJustPressed(kb.resetCar)) resetPressed = true;

    throttle = Math.max(throttle, kbThrottle);
    brake = Math.max(brake, kbBrake);
    if (kbSteer !== 0) steer = kbSteer;
    if (kbHandbrake) handbrake = true;

    // 2. Gamepad / Steering Wheel polling
    const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
    const activePad = Array.from(gamepads).find((gp) => gp && gp.connected) ?? null;

    if (activePad) {
      const isWheelProfile =
        this.settings.mode === 'wheel' ||
        /wheel|g29|g920|g923|thrustmaster|fanatec|moza/i.test(activePad.id);

      const rawAxis0 = activePad.axes[0] ?? 0;
      const deadzone = isWheelProfile ? 0.015 : 0.09;
      const padSteer =
        Math.abs(rawAxis0) < deadzone
          ? 0
          : Math.sign(rawAxis0) * ((Math.abs(rawAxis0) - deadzone) / (1 - deadzone));

      // Scale for 900 deg wheel sensitivity if configured
      const wheelScale = isWheelProfile
        ? Math.min(1.6, 900 / Math.max(270, this.settings.wheelMaxAngleDeg))
        : 1.0;

      let padThrottle = activePad.buttons[7]?.value ?? 0; // RT / R2
      let padBrake = activePad.buttons[6]?.value ?? 0; // LT / L2
      let padClutch = 0;

      if (isWheelProfile && activePad.axes.length >= 3) {
        // Common SimRacing pedal axes fallback
        const axThrottle = activePad.axes[1] !== undefined ? Math.max(0, (1 - activePad.axes[1]) * 0.5) : 0;
        const axBrake = activePad.axes[2] !== undefined ? Math.max(0, (1 - activePad.axes[2]) * 0.5) : 0;
        const axClutch = activePad.axes[3] !== undefined ? Math.max(0, (1 - activePad.axes[3]) * 0.5) : 0;
        if (padThrottle === 0) padThrottle = axThrottle;
        if (padBrake === 0) padBrake = axBrake;
        padClutch = axClutch;
      }

      const padHandbrake = Boolean(activePad.buttons[0]?.pressed || activePad.buttons[1]?.pressed);
      const padShiftUp = Boolean(activePad.buttons[5]?.pressed); // RB / R1
      const padShiftDown = Boolean(activePad.buttons[4]?.pressed); // LB / L1
      const padCamera = Boolean(activePad.buttons[3]?.pressed); // Y / Triangle
      const padReset = Boolean(activePad.buttons[2]?.pressed); // X / Square

      const padActive =
        Math.abs(padSteer) > 0.05 ||
        padThrottle > 0.08 ||
        padBrake > 0.08 ||
        padHandbrake ||
        padShiftUp ||
        padShiftDown;

      if (padActive && this.settings.mode === 'auto') {
        const nextType = isWheelProfile ? 'wheel' : 'gamepad';
        if (this.settings.detectedDevice !== nextType) {
          this.settings.detectedDevice = nextType;
          this.onDetectedChange?.(nextType);
        }
      }

      if (Math.abs(padSteer) > 0.01) {
        steer = Math.max(-1, Math.min(1, padSteer * wheelScale));
      }
      throttle = Math.max(throttle, padThrottle);
      brake = Math.max(brake, padBrake);
      clutch = Math.max(clutch, padClutch);
      if (padHandbrake) handbrake = true;

      if (padShiftUp && !this.prevGamepadButtons.has(5)) shiftUpPressed = true;
      if (padShiftDown && !this.prevGamepadButtons.has(4)) shiftDownPressed = true;
      if (padCamera && !this.prevGamepadButtons.has(3)) cameraPressed = true;
      if (padReset && !this.prevGamepadButtons.has(2)) resetPressed = true;

      this.prevGamepadButtons.clear();
      activePad.buttons.forEach((b, idx) => {
        if (b.pressed) this.prevGamepadButtons.add(idx);
      });

      // Surface-based Haptic Rumble
      if (this.settings.rumbleEnabled && activePad.vibrationActuator && !isAirborne && speedKmh > 12) {
        const surfaceRoughness =
          surface === 'loose_gravel'
            ? 0.28
            : surface === 'deep_mud'
              ? 0.35
              : surface === 'compact_dirt'
                ? 0.18
                : surface === 'snow'
                  ? 0.14
                  : 0.03;
        const speedFactor = Math.min(1, speedKmh / 140);
        const rumble = surfaceRoughness * speedFactor;
        if (rumble > 0.04) {
          activePad.vibrationActuator
            .playEffect('dual-rumble', {
              duration: 70,
              strongMagnitude: rumble * 0.65,
              weakMagnitude: rumble,
            })
            .catch(() => {});
        }
      }
    }

    // 3. Touch / Mobile HUD inputs
    if (this.touchState.throttle > 0) throttle = Math.max(throttle, this.touchState.throttle);
    if (this.touchState.brake > 0) brake = Math.max(brake, this.touchState.brake);
    if (this.touchState.handbrake) handbrake = true;

    if (
      (this.settings.mode === 'touch' || this.settings.detectedDevice === 'touch') &&
      this.settings.touchLayout === 'gyro' &&
      Math.abs(this.gyroSteer) > 0.01
    ) {
      steer = this.gyroSteer;
    } else if (Math.abs(this.touchState.steer) > 0.01) {
      steer = this.touchState.steer;
    }

    if (this.touchState.shiftUpQueued) {
      shiftUpPressed = true;
      this.touchState.shiftUpQueued = false;
    }
    if (this.touchState.shiftDownQueued) {
      shiftDownPressed = true;
      this.touchState.shiftDownQueued = false;
    }
    if (this.touchState.cameraQueued) {
      cameraPressed = true;
      this.touchState.cameraQueued = false;
    }
    if (this.touchState.resetQueued) {
      resetPressed = true;
      this.touchState.resetQueued = false;
    }

    // Snapshot keys for edge detection
    this.prevKeysDown = new Set(this.keysDown);

    return {
      throttle: Math.max(0, Math.min(1, throttle)),
      brake: Math.max(0, Math.min(1, brake)),
      clutch: Math.max(0, Math.min(1, clutch)),
      steer: Math.max(-1, Math.min(1, steer)),
      handbrake,
      shiftUpPressed,
      shiftDownPressed,
      cameraPressed,
      resetPressed,
    };
  }
}
