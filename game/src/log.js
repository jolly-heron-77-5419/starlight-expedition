// The expedition log: timestamped entries of what the ship found, in mission time.
// The renderer shows the newest entries in the side panel; the judge reads them too.

export class ExpeditionLog {
  constructor() {
    this.entries = [];
  }

  /** Add an entry stamped with the mission clock (seconds elapsed). */
  add(elapsedSeconds, text) {
    const total = Math.max(0, Math.floor(elapsedSeconds));
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    const stamp = `T+${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    this.entries.push({ stamp, text });
    if (this.entries.length > 40) this.entries.shift();
  }

  /** The newest `count` entries, oldest first. */
  latest(count) {
    return this.entries.slice(-count);
  }

  get length() {
    return this.entries.length;
  }
}
