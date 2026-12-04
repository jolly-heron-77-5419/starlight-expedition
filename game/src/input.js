// Keyboard and mouse input: thrust keys, scan/dock actions, click-to-fly waypoint,
// and the HUD buttons. The canvas maps screen pixels back to world coordinates
// through the camera the renderer owns.

export const KEY_THRUST = {
  ArrowUp: { x: 0, y: -1 },
  KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  KeyS: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  KeyD: { x: 1, y: 0 },
};

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    /** World-space waypoint the ship auto-flies toward, or null. */
    this.waypoint = null;
    /** Mouse position in screen pixels (for hover hints). */
    this.mouse = { x: 0, y: 0 };
    /** One-shot actions queued since the last read: 'scan' | 'dock' | 'start' | 'restart'. */
    this.queued = [];
    this.onClickWorld = null;
    this.onButton = null;
    this.paused = false;
    this.muted = false;
    this._bind();
  }

  _bind() {
    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      const code = event.code;
      if (KEY_THRUST[code]) {
        this.keys.add(code);
        event.preventDefault();
        return;
      }
      if (code === 'KeyE' || code === 'Space') {
        this.queued.push('scan');
        event.preventDefault();
      } else if (code === 'KeyF') {
        this.queued.push('dock');
      } else if (code === 'Enter') {
        this.queued.push('start');
      } else if (code === 'KeyR') {
        this.queued.push('restart');
      } else if (code === 'KeyP' || code === 'Escape') {
        this.paused = !this.paused;
      } else if (code === 'KeyM') {
        this.muted = !this.muted;
      }
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    this.canvas.addEventListener('mousemove', (event) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = event.clientX - rect.left;
      this.mouse.y = event.clientY - rect.top;
    });
    this.canvas.addEventListener('click', (event) => {
      const rect = this.canvas.getBoundingClientRect();
      const sx = event.clientX - rect.left;
      const sy = event.clientY - rect.top;
      if (this.onButton) {
        const action = this.onButton(sx, sy);
        if (action) {
          this.queued.push(action);
          return;
        }
      }
      if (this.onClickWorld) this.onClickWorld(sx, sy);
    });
    this.canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  /** Thrust vector from the keys held down, normalised. */
  keyThrust() {
    let x = 0;
    let y = 0;
    for (const code of this.keys) {
      const dir = KEY_THRUST[code];
      if (dir) {
        x += dir.x;
        y += dir.y;
      }
    }
    const mag = Math.hypot(x, y);
    if (mag === 0) return { x: 0, y: 0 };
    return { x: x / mag, y: y / mag };
  }

  /** Take and clear the queued one-shot actions. */
  takeQueued() {
    const out = this.queued;
    this.queued = [];
    return out;
  }
}
