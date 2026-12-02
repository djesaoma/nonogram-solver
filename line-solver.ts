export class LineSolver {
  constructor(maxLen, maxBlocks) {
    this.maxLen = maxLen;
    this.maxBlocks = maxBlocks;
    const states = (maxLen + 1) * (maxBlocks + 1);
    this.forward = new Float64Array(states);
    this.backward = new Float64Array(states);
    this.prefixFilled = new Uint16Array(maxLen + 1);
    this.prefixEmpty = new Uint16Array(maxLen + 1);
    this.fillDiff = new Float64Array(maxLen + 1);
    this.canFill = new Uint8Array(maxLen);
    this.canEmpty = new Uint8Array(maxLen);
    this.fillWays = new Float64Array(maxLen);
    this.totalWays = 0;
  }

  solve(grid, offset, stride, length, clue, meter) {
    const blocks = clue.length;
    if (length > this.maxLen || blocks > this.maxBlocks) return -1;
    this.canFill.fill(0, 0, length);
    this.canEmpty.fill(0, 0, length);
    this.fillWays.fill(0, 0, length);
    this.totalWays = 0;

    let minimumLength = blocks === 0 ? 0 : blocks - 1;
    for (let i = 0; i < blocks; i++) {
      if (clue[i] < 1) return 0;
      minimumLength += clue[i];
    }
    if (minimumLength > length) return 0;

    const width = length + 1;
    const stateCount = (blocks + 1) * width;
    const charge = stateCount * 3 + length;
    if (meter.used + charge > meter.limit) return -1;
    meter.used += charge;

    this.forward.fill(0, 0, stateCount);
    this.backward.fill(0, 0, stateCount);
    this.fillDiff.fill(0, 0, length + 1);
    this.prefixFilled[0] = 0;
    this.prefixEmpty[0] = 0;
    for (let pos = 0; pos < length; pos++) {
      const cell = grid[offset + pos * stride];
      this.prefixFilled[pos + 1] = this.prefixFilled[pos] + (cell === 1 ? 1 : 0);
      this.prefixEmpty[pos + 1] = this.prefixEmpty[pos] + (cell === 0 ? 1 : 0);
    }

    this.forward[0] = 1;
    for (let block = 0; block <= blocks; block++) {
      const rowBase = block * width;
      for (let pos = 0; pos <= length; pos++) {
        const ways = this.forward[rowBase + pos];
        if (ways === 0) continue;
        if (pos < length && grid[offset + pos * stride] !== 1) {
          this.forward[rowBase + pos + 1] += ways;
        }
        if (block === blocks) continue;
        const end = pos + clue[block];
        if (end > length || this.prefixEmpty[end] !== this.prefixEmpty[pos]) continue;
        if (block + 1 < blocks) {
          if (end >= length || grid[offset + end * stride] === 1) continue;
          this.forward[(block + 1) * width + end + 1] += ways;
        } else {
          this.forward[(block + 1) * width + end] += ways;
        }
      }
    }

    this.backward[blocks * width + length] = 1;
    for (let block = blocks; block >= 0; block--) {
      const rowBase = block * width;
      for (let pos = length - 1; pos >= 0; pos--) {
        let ways = 0;
        if (grid[offset + pos * stride] !== 1) ways += this.backward[rowBase + pos + 1];
        if (block < blocks) {
          const end = pos + clue[block];
          if (end <= length && this.prefixEmpty[end] === this.prefixEmpty[pos]) {
            if (block + 1 < blocks) {
              if (end < length && grid[offset + end * stride] !== 1) {
                ways += this.backward[(block + 1) * width + end + 1];
              }
            } else {
              ways += this.backward[(block + 1) * width + end];
            }
          }
        }
        this.backward[rowBase + pos] = ways;
      }
    }

    this.totalWays = this.backward[0];
    if (this.totalWays === 0) return 0;

    for (let block = 0; block <= blocks; block++) {
      const rowBase = block * width;
      for (let pos = 0; pos < length; pos++) {
        if (grid[offset + pos * stride] !== 1
          && this.forward[rowBase + pos] > 0
          && this.backward[rowBase + pos + 1] > 0) {
          this.canEmpty[pos] = 1;
        }
        if (block === blocks) continue;
        const end = pos + clue[block];
        if (end > length || this.prefixEmpty[end] !== this.prefixEmpty[pos]) continue;
        let next = end;
        if (block + 1 < blocks) {
          if (end >= length || grid[offset + end * stride] === 1) continue;
          next++;
        }
        const ways = this.forward[rowBase + pos] * this.backward[(block + 1) * width + next];
        if (ways <= 0) continue;
        this.fillDiff[pos] += ways;
        this.fillDiff[end] -= ways;
        if (block + 1 < blocks) this.canEmpty[end] = 1;
      }
    }

    let active = 0;
    for (let pos = 0; pos < length; pos++) {
      active += this.fillDiff[pos];
      this.fillWays[pos] = active;
      if (active > 0) this.canFill[pos] = 1;
    }
    return 1;
  }
}
