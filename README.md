[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Node.js](https://img.shields.io/badge/Node-22-green.svg)](https://nodejs.org/)
[![make.fun](https://img.shields.io/badge/make.fun-bounty-blue.svg)](https://make.fun/bounty/nonogram-solver-01-run-20261202)

# Nonogram Solver

A fast, deterministic nonogram (paint-by-numbers) solver written in TypeScript for Node 22. Solves a set of 10 puzzles within a 60-second wall budget using exact DP line solving, constraint propagation, full probing, and backtracking search with a work-based budget (no clock reads, so two runs produce byte-identical output).

Bounty: https://make.fun/bounty/nonogram-solver-01-run-20261202

## Usage

```sh
node main.ts
```

Reads puzzles from `MAKEFUN_INPUT_DIR` (default `/input`) and writes `solution.txt` files to `MAKEFUN_OUTPUT_DIR` (default `/output`), one directory per instance id. Each `solution.txt` holds the grid as `#` (filled) and `.` (empty), one line per row.

## How it works

- `parse.ts` — reads `puzzle.txt` (width, height, row clues, column clues).
- `line-solver.ts` — exact DP line solver giving per-cell can-fill / can-empty plus arrangement counts.
- `propagation.ts` — queue of dirty rows/columns; assigns forced cells, keeps a trail for backtracking.
- `probing.ts` — tries both values for undecided cells and commits cells forced in both branches.
- `search.ts` — backtracking search branching on the cell whose fill probability is farthest from 0.5.
- `budget.ts` — deterministic work budget (line-solve DP operations), allocated by puzzle size.
- `verify.ts` — checks a grid against every row and column clue before it is written.

## License

MIT
