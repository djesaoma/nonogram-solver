function parseClue(line) {
  if (line === undefined) return null;
  const value = line.trim();
  if (value === '0') return new Int32Array(0);
  if (value.length === 0) return null;
  const parts = value.split(/\s+/);
  const blocks = new Int32Array(parts.length);
  for (let i = 0; i < parts.length; i++) {
    if (!/^[1-9]\d*$/.test(parts[i])) return null;
    const block = Number(parts[i]);
    if (!Number.isSafeInteger(block) || block > 70) return null;
    blocks[i] = block;
  }
  return blocks;
}

function emptyClues(count) {
  const clues = new Array(count);
  for (let i = 0; i < count; i++) clues[i] = new Int32Array(0);
  return clues;
}

export function parsePuzzle(text) {
  const lines = String(text ?? '').split(/\r\n|\n|\r/);
  while (lines.length > 1 && lines[lines.length - 1].trim() === '') lines.pop();
  const header = (lines[0] ?? '').trim().split(/\s+/);
  const parsedW = Number(header[0]);
  const parsedH = Number(header[1]);
  const dimensionsOkay = header.length === 2
    && Number.isSafeInteger(parsedW) && parsedW >= 1 && parsedW <= 70
    && Number.isSafeInteger(parsedH) && parsedH >= 1 && parsedH <= 70;
  const W = dimensionsOkay ? parsedW : 1;
  const H = dimensionsOkay ? parsedH : 1;
  const rows = emptyClues(H);
  const cols = emptyClues(W);
  if (!dimensionsOkay) return { W, H, rows, cols, valid: false };

  let valid = lines.length === 1 + H + W;
  let rowSum = 0;
  let colSum = 0;
  for (let y = 0; y < H; y++) {
    const clue = parseClue(lines[y + 1]);
    if (clue === null) {
      valid = false;
      continue;
    }
    rows[y] = clue;
    let sum = 0;
    for (let i = 0; i < clue.length; i++) sum += clue[i];
    if (sum + Math.max(0, clue.length - 1) > W) valid = false;
    rowSum += sum;
  }
  for (let x = 0; x < W; x++) {
    const clue = parseClue(lines[1 + H + x]);
    if (clue === null) {
      valid = false;
      continue;
    }
    cols[x] = clue;
    let sum = 0;
    for (let i = 0; i < clue.length; i++) sum += clue[i];
    if (sum + Math.max(0, clue.length - 1) > H) valid = false;
    colSum += sum;
  }
  if (rowSum !== colSum) valid = false;
  return { W, H, rows, cols, valid };
}
