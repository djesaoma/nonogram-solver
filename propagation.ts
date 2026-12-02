import { LineSolver } from './line-solver.ts';

export class NonogramState {
  constructor(puzzle, meter) {
    this.puzzle = puzzle;
    this.W = puzzle.W;
    this.H = puzzle.H;
    this.size = this.W * this.H;
    this.meter = meter;
    this.grid = new Int8Array(this.size);
    this.grid.fill(-1);
    this.rowFillProbability = new Float64Array(this.size);
    this.colFillProbability = new Float64Array(this.size);
    this.rowWays = new Float64Array(this.H);
    this.colWays = new Float64Array(this.W);
    this.rowCacheDirty = new Uint8Array(this.H);
    this.rowCacheDirty.fill(1);
    this.colCacheDirty = new Uint8Array(this.W);
    this.colCacheDirty.fill(1);
    this.trail = new Int32Array(this.size);
    this.trailTop = 0;
    this.lineCount = this.W + this.H;
    this.queue = new Int32Array(this.lineCount);
    this.dirty = new Uint8Array(this.lineCount);
    this.head = 0;
    this.tail = 0;
    this.queued = 0;
    let maxBlocks = 0;
    for (let i = 0; i < puzzle.rows.length; i++) maxBlocks = Math.max(maxBlocks, puzzle.rows[i].length);
    for (let i = 0; i < puzzle.cols.length; i++) maxBlocks = Math.max(maxBlocks, puzzle.cols[i].length);
    this.lineSolver = new LineSolver(Math.max(this.W, this.H), maxBlocks);
  }

  assign(index, value) {
    if (index < 0 || index >= this.size || (value !== 0 && value !== 1)) return false;
    const current = this.grid[index];
    if (current !== -1) return current === value;
    this.grid[index] = value;
    this.trail[this.trailTop++] = index;
    return true;
  }

  rollback(mark) {
    if (mark < 0 || mark > this.trailTop) throw new Error('invalid trail mark');
    while (this.trailTop > mark) {
      const index = this.trail[--this.trailTop];
      this.grid[index] = -1;
      this.rowCacheDirty[Math.floor(index / this.W)] = 1;
      this.colCacheDirty[index % this.W] = 1;
    }
    this.clearQueue();
  }

  refreshProbabilities() {
    for (let line = 0; line < this.lineCount; line++) {
      const isRow = line < this.H;
      const position = isRow ? line : line - this.H;
      const dirty = isRow ? this.rowCacheDirty : this.colCacheDirty;
      if (!dirty[position]) continue;
      const length = isRow ? this.W : this.H;
      const offset = isRow ? position * this.W : position;
      const stride = isRow ? 1 : this.W;
      const clue = isRow ? this.puzzle.rows[position] : this.puzzle.cols[position];
      const result = this.lineSolver.solve(this.grid, offset, stride, length, clue, this.meter);
      if (result !== 1) return result;
      const fillProbability = isRow ? this.rowFillProbability : this.colFillProbability;
      const totalWays = this.lineSolver.totalWays;
      if (isRow) this.rowWays[position] = totalWays;
      else this.colWays[position] = totalWays;
      for (let pos = 0; pos < length; pos++) {
        const index = isRow ? position * this.W + pos : pos * this.W + position;
        fillProbability[index] = this.lineSolver.fillWays[pos] / totalWays;
      }
      dirty[position] = 0;
    }
    return 1;
  }

  propagateAll() {
    this.clearQueue();
    for (let line = 0; line < this.lineCount; line++) this.enqueue(line);
    return this.drainQueue();
  }

  propagateCells(cells, count) {
    this.clearQueue();
    for (let i = 0; i < count; i++) {
      if (cells[i] < 0 || cells[i] >= this.size) return 0;
    }
    for (let i = 0; i < count; i++) {
      const index = cells[i];
      this.enqueue(Math.floor(index / this.W));
      this.enqueue(this.H + index % this.W);
    }
    return this.drainQueue();
  }

  enqueue(line) {
    if (this.dirty[line]) return;
    this.dirty[line] = 1;
    this.queue[this.tail] = line;
    this.tail = (this.tail + 1) % this.lineCount;
    this.queued++;
  }

  clearQueue() {
    this.dirty.fill(0);
    this.head = 0;
    this.tail = 0;
    this.queued = 0;
  }

  drainQueue() {
    while (this.queued > 0) {
      const line = this.queue[this.head];
      this.head = (this.head + 1) % this.lineCount;
      this.queued--;
      this.dirty[line] = 0;
      const isRow = line < this.H;
      const position = isRow ? line : line - this.H;
      const length = isRow ? this.W : this.H;
      const offset = isRow ? position * this.W : position;
      const stride = isRow ? 1 : this.W;
      const clue = isRow ? this.puzzle.rows[position] : this.puzzle.cols[position];
      const result = this.lineSolver.solve(this.grid, offset, stride, length, clue, this.meter);
      if (result !== 1) {
        this.clearQueue();
        return result;
      }
      const fillProbability = isRow ? this.rowFillProbability : this.colFillProbability;
      const totalWays = this.lineSolver.totalWays;
      if (isRow) this.rowWays[position] = totalWays;
      else this.colWays[position] = totalWays;
      for (let pos = 0; pos < length; pos++) {
        const index = isRow ? position * this.W + pos : pos * this.W + position;
        fillProbability[index] = this.lineSolver.fillWays[pos] / totalWays;
      }
      if (isRow) this.rowCacheDirty[position] = 0;
      else this.colCacheDirty[position] = 0;
      for (let pos = 0; pos < length; pos++) {
        const index = isRow ? position * this.W + pos : pos * this.W + position;
        const current = this.grid[index];
        const canFill = this.lineSolver.canFill[pos];
        const canEmpty = this.lineSolver.canEmpty[pos];
        if (!canFill && !canEmpty) {
          this.clearQueue();
          return 0;
        }
        const forced = !canFill ? 0 : !canEmpty ? 1 : -1;
        if (forced === -1) continue;
        if (current !== -1) {
          if (current !== forced) {
            this.clearQueue();
            return 0;
          }
          continue;
        }
        this.grid[index] = forced;
        this.trail[this.trailTop++] = index;
        if (isRow) this.enqueue(this.H + pos);
        else this.enqueue(pos);
      }
    }
    return 1;
  }
}
