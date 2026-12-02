import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { BudgetScheduler } from './budget.ts';
import { parsePuzzle } from './parse.ts';
import { Prober } from './probing.ts';
import { NonogramState } from './propagation.ts';
import { SearchSolver } from './search.ts';
import { verifyGrid } from './verify.ts';

const inputDirectory = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const outputDirectory = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const scheduler = new BudgetScheduler();
const ids = readdirSync(inputDirectory).sort();

function renderGrid(grid, width, height) {
  const rows = new Array(height);
  for (let y = 0; y < height; y++) {
    let row = '';
    for (let x = 0; x < width; x++) row += grid[y * width + x] === 1 ? '#' : '.';
    rows[y] = row;
  }
  return rows.join('\n') + '\n';
}

for (const id of ids) {
  let puzzle = parsePuzzle('1 1\n0\n0\n');
  let state = null;
  try {
    puzzle = parsePuzzle(readFileSync(join(inputDirectory, id, 'puzzle.txt'), 'utf8'));
    if (puzzle.valid) {
      const meter = scheduler.start(puzzle.W * puzzle.H);
      let search = null;
      let solved = false;
      try {
        state = new NonogramState(puzzle, meter);
        const prober = new Prober(state);
        search = new SearchSolver(state, prober);
        solved = search.solve();
      } finally {
        console.error(`DONE ${id} solved=${solved} stoppedForBudget=${search?.stoppedForBudget ?? false} work=${meter.used}/${meter.limit}`);
        scheduler.finish(meter);
      }
    }
  } catch {
    // The current partial grid remains a safe, correctly sized format fallback.
  }

  const candidate = state?.grid ?? new Int8Array(puzzle.W * puzzle.H);
  const candidateIsSolution = verifyGrid(puzzle, candidate);
  if (!candidateIsSolution) {
    for (let i = 0; i < candidate.length; i++) {
      if (candidate[i] !== 1) candidate[i] = 0;
    }
  }
  verifyGrid(puzzle, candidate);
  const answer = renderGrid(candidate, puzzle.W, puzzle.H);
  const instanceOutput = join(outputDirectory, id);
  mkdirSync(instanceOutput, { recursive: true });
  writeFileSync(join(instanceOutput, 'solution.txt'), answer, 'utf8');
}
