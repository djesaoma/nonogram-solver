function lineMatches(grid, offset, stride, length, clue) {
  let blockIndex = 0;
  let run = 0;
  for (let pos = 0; pos < length; pos++) {
    const cell = grid[offset + pos * stride];
    if (cell === 1) {
      run++;
    } else if (cell === 0) {
      if (run > 0) {
        if (clue[blockIndex++] !== run) return false;
        run = 0;
      }
    } else {
      return false;
    }
  }
  if (run > 0 && clue[blockIndex++] !== run) return false;
  return blockIndex === clue.length;
}

export function verifyGrid(puzzle, grid) {
  if (!puzzle.valid || grid.length !== puzzle.W * puzzle.H) return false;
  for (let y = 0; y < puzzle.H; y++) {
    if (!lineMatches(grid, y * puzzle.W, 1, puzzle.W, puzzle.rows[y])) return false;
  }
  for (let x = 0; x < puzzle.W; x++) {
    if (!lineMatches(grid, x, puzzle.W, puzzle.H, puzzle.cols[x])) return false;
  }
  return true;
}
