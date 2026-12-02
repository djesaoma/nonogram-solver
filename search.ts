import { Prober } from './probing.ts';
import { NonogramState } from './propagation.ts';
import { verifyGrid } from './verify.ts';

export class SearchSolver {
  constructor(state, prober) {
    this.state = state;
    this.prober = prober;
    this.seed = new Int32Array(1);
    this.branchIndex = -1;
    this.branchValue = 1;
    this.stoppedForBudget = false;
    this.probeWorkLimit = 0;
  }

  solve() {
    const propagated = this.state.propagateAll();
    if (propagated !== 1) {
      this.stoppedForBudget = propagated === -1;
      return false;
    }
    const remainingWork = this.state.meter.limit - this.state.meter.used;
    const large = this.state.size > 2500;
    this.probeWorkLimit = this.state.meter.used + Math.floor(remainingWork * (large ? 0.01 : 0.60));
    const probed = this.prober.run(large ? 0 : Number.POSITIVE_INFINITY, this.probeWorkLimit);
    if (probed === 0) return false;
    return this.visit(0);
  }

  visit(depth) {
    if (this.stoppedForBudget) return false;
    if (this.isComplete()) return verifyGrid(this.state.puzzle, this.state.grid);

    const selected = this.chooseBranch(depth);
    if (selected !== 1) {
      this.stoppedForBudget = selected === -1;
      return false;
    }

    const branchIndex = this.branchIndex;
    const branchValue = this.branchValue;
    for (let attempt = 0; attempt < 2; attempt++) {
      const value = attempt === 0 ? branchValue : 1 - branchValue;
      const mark = this.state.trailTop;
      if (!this.state.assign(branchIndex, value)) continue;
      this.seed[0] = branchIndex;
      const propagated = this.state.propagateCells(this.seed, 1);
      if (propagated === -1) {
        this.state.rollback(mark);
        this.stoppedForBudget = true;
        return false;
      }
      if (propagated === 1 && this.visit(depth + 1)) return true;
      this.state.rollback(mark);
      if (this.stoppedForBudget) return false;
    }
    return false;
  }

  isComplete() {
    for (let i = 0; i < this.state.size; i++) {
      if (this.state.grid[i] === -1) return false;
    }
    return true;
  }

  chooseBranch(depth) {
    const refreshed = this.state.refreshProbabilities();
    if (refreshed !== 1) return refreshed;
    let bestScore = Number.NEGATIVE_INFINITY;
    this.branchIndex = -1;
    for (let index = 0; index < this.state.size; index++) {
      if (this.state.grid[index] !== -1) continue;
      const row = this.state.rowFillProbability[index];
      const column = this.state.colFillProbability[index];
      const fill = row * column;
      const empty = (1 - row) * (1 - column);
      const denominator = fill + empty;
      const probability = denominator > 0 ? fill / denominator : 0.5;
      const rowWays = Math.max(1, this.state.rowWays[Math.floor(index / this.state.W)]);
      const colWays = Math.max(1, this.state.colWays[index % this.state.W]);
      const score = -(Math.log(rowWays) + Math.log(colWays)) + Math.abs(probability - 0.5) * 0.001;
      if (score > bestScore) {
        bestScore = score;
        this.branchIndex = index;
        this.branchValue = probability >= 0.5 ? 1 : 0;
      }
    }
    return this.branchIndex >= 0 ? 1 : 0;
  }
}
