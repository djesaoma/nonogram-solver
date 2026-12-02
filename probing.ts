import { NonogramState } from './propagation.ts';

export class Prober {
  constructor(state) {
    this.state = state;
    this.queue = new Int32Array(state.size);
    this.queued = new Uint8Array(state.size);
    this.stamps = new Uint32Array(state.size);
    this.values = new Int8Array(state.size);
    this.savedIndex = new Int32Array(state.size);
    this.savedValue = new Int8Array(state.size);
    this.commitIndex = new Int32Array(state.size);
    this.commitValue = new Int8Array(state.size);
    this.seeds = new Int32Array(state.size);
    this.epoch = 0;
    this.head = 0;
    this.tail = 0;
    this.count = 0;
  }

  run(maxProbes = Number.POSITIVE_INFINITY, workLimit = Number.POSITIVE_INFINITY) {
    const probeLimit = maxProbes === Number.POSITIVE_INFINITY
      ? Number.POSITIVE_INFINITY
      : Number.isFinite(maxProbes) ? Math.max(0, Math.floor(maxProbes)) : 0;
    this.clearProbeQueue();
    const originalLimit = this.state.meter.limit;
    const boundedWorkLimit = Number.isFinite(workLimit)
      ? Math.max(this.state.meter.used, Math.floor(workLimit))
      : originalLimit;
    const activeLimit = Math.min(originalLimit, boundedWorkLimit);
    if (activeLimit <= this.state.meter.used) return 1;
    this.state.meter.limit = activeLimit;
    try {
    for (let index = 0; index < this.state.size; index++) {
      if (this.state.grid[index] === -1) this.enqueueProbe(index);
    }
    let tried = 0;
    while (this.count > 0 && tried < probeLimit) {
      const index = this.dequeueProbe();
      if (this.state.grid[index] !== -1) continue;
      tried++;
      const base = this.state.trailTop;
      this.epoch++;
      if (this.epoch === 0) {
        this.stamps.fill(0);
        this.epoch = 1;
      }

      const firstStatus = this.tryValue(index, 1);
      let savedCount = 0;
      if (firstStatus === -1) {
        this.state.rollback(base);
        this.clearProbeQueue();
        return -1;
      }
      if (firstStatus === 1) {
        for (let i = base; i < this.state.trailTop; i++) {
          const changed = this.state.trail[i];
          const value = this.state.grid[changed];
          this.savedIndex[savedCount] = changed;
          this.savedValue[savedCount++] = value;
          this.stamps[changed] = this.epoch;
          this.values[changed] = value;
        }
      }
      this.state.rollback(base);

      const secondStatus = this.tryValue(index, 0);
      let commitCount = 0;
      if (secondStatus === -1) {
        this.state.rollback(base);
        this.clearProbeQueue();
        return -1;
      }
      if (firstStatus === 0 && secondStatus === 0) {
        this.state.rollback(base);
        this.clearProbeQueue();
        return 0;
      }
      if (firstStatus === 0) {
        for (let i = base; i < this.state.trailTop; i++) {
          const changed = this.state.trail[i];
          this.commitIndex[commitCount] = changed;
          this.commitValue[commitCount++] = this.state.grid[changed];
        }
      } else if (secondStatus === 0) {
        for (let i = 0; i < savedCount; i++) {
          this.commitIndex[commitCount] = this.savedIndex[i];
          this.commitValue[commitCount++] = this.savedValue[i];
        }
      } else {
        for (let i = base; i < this.state.trailTop; i++) {
          const changed = this.state.trail[i];
          if (this.stamps[changed] === this.epoch && this.values[changed] === this.state.grid[changed]) {
            this.commitIndex[commitCount] = changed;
            this.commitValue[commitCount++] = this.state.grid[changed];
          }
        }
      }
      this.state.rollback(base);

      let seedCount = 0;
      for (let i = 0; i < commitCount; i++) {
        const changed = this.commitIndex[i];
        if (this.state.grid[changed] === -1) {
          if (!this.state.assign(changed, this.commitValue[i])) {
            this.clearProbeQueue();
            return 0;
          }
          this.seeds[seedCount++] = changed;
        } else if (this.state.grid[changed] !== this.commitValue[i]) {
          this.clearProbeQueue();
          return 0;
        }
      }
      if (seedCount > 0) {
        const propagated = this.state.propagateCells(this.seeds, seedCount);
        if (propagated !== 1) {
          this.clearProbeQueue();
          return propagated;
        }
        for (let i = base; i < this.state.trailTop; i++) this.enqueueChangedLines(this.state.trail[i]);
      }
    }
    return 1;
    } finally {
      this.state.meter.limit = originalLimit;
    }
  }

  tryValue(index, value) {
    if (!this.state.assign(index, value)) return 0;
    this.seeds[0] = index;
    return this.state.propagateCells(this.seeds, 1);
  }

  enqueueChangedLines(index) {
    const row = Math.floor(index / this.state.W);
    const column = index % this.state.W;
    for (let x = 0; x < this.state.W; x++) this.enqueueProbe(row * this.state.W + x);
    for (let y = 0; y < this.state.H; y++) this.enqueueProbe(y * this.state.W + column);
  }

  enqueueProbe(index) {
    if (this.state.grid[index] !== -1 || this.queued[index]) return;
    this.queued[index] = 1;
    this.queue[this.tail] = index;
    this.tail = (this.tail + 1) % this.state.size;
    this.count++;
  }

  dequeueProbe() {
    const index = this.queue[this.head];
    this.head = (this.head + 1) % this.state.size;
    this.count--;
    this.queued[index] = 0;
    return index;
  }

  clearProbeQueue() {
    this.queued.fill(0);
    this.head = 0;
    this.tail = 0;
    this.count = 0;
  }
}
