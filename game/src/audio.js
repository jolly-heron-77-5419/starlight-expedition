// Tiny WebAudio bleeps, synthesised at run time — no sound files, no network.
// The context is created on the first user gesture; headless runs stay silent.

export class SoundBank {
  constructor() {
    this.context = null;
    this.muted = false;
  }

  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume().catch(() => {});
      return;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      this.context = new AudioContext();
    } catch {
      this.context = null;
    }
  }

  _tone(freq, seconds, type, gainValue, when = 0) {
    if (!this.context || this.muted) return;
    try {
      const now = this.context.currentTime + when;
      const osc = this.context.createOscillator();
      const gain = this.context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainValue, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
      osc.connect(gain);
      gain.connect(this.context.destination);
      osc.start(now);
      osc.stop(now + seconds + 0.05);
    } catch {
      // Sound is garnish; a failed beep never breaks the game.
    }
  }

  /** Two-note ping when a scan answers. */
  scan() {
    this._tone(660, 0.14, 'sine', 0.12);
    this._tone(990, 0.2, 'sine', 0.1, 0.1);
  }

  /** Little rising arpeggio when a discovery lands. */
  discovery() {
    this._tone(523, 0.16, 'triangle', 0.14);
    this._tone(659, 0.16, 'triangle', 0.14, 0.09);
    this._tone(784, 0.28, 'triangle', 0.16, 0.18);
  }

  /** Low thunk when the ship docks and harvests. */
  dock() {
    this._tone(180, 0.22, 'square', 0.08);
    this._tone(120, 0.3, 'sine', 0.12, 0.08);
  }

  /** Soft click for a waypoint set. */
  waypoint() {
    this._tone(880, 0.07, 'sine', 0.07);
  }
}
