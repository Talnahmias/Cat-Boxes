import type {
  CatPos,
  Challenge,
  PieceCell,
  PieceDef,
  Placement,
  PlacementMap,
} from "./types";

/** A cell projected onto the board (absolute grid coordinates). */
export interface WorldCell {
  x: number;
  y: number;
  kind: PieceCell["kind"];
}

/**
 * Rotate a local piece cell by `rotation` quarter turns clockwise.
 * Rotation is performed around the origin; the result is NOT normalised so
 * coordinates may be negative. Callers translate by the placement afterwards.
 */
export function rotateCell(cell: PieceCell, rotation: number): PieceCell {
  const r = ((rotation % 4) + 4) % 4;
  let { cx, cy } = cell;
  for (let i = 0; i < r; i++) {
    const ncx = -cy;
    const ncy = cx;
    cx = ncx;
    cy = ncy;
  }
  // Normalise -0 to 0 so equality checks and serialisation stay clean.
  return { cx: cx === 0 ? 0 : cx, cy: cy === 0 ? 0 : cy, kind: cell.kind };
}

/** Normalise rotated cells so the minimum cx/cy become 0. */
export function normalizeCells(cells: PieceCell[]): PieceCell[] {
  const minX = Math.min(...cells.map((c) => c.cx));
  const minY = Math.min(...cells.map((c) => c.cy));
  return cells.map((c) => ({ cx: c.cx - minX, cy: c.cy - minY, kind: c.kind }));
}

/** Get the rotated + normalised local cells of a piece for a given rotation. */
export function orientedCells(piece: PieceDef, rotation: number): PieceCell[] {
  return normalizeCells(piece.cells.map((c) => rotateCell(c, rotation)));
}

/** Project a piece's cells onto the board for a given placement. */
export function worldCells(piece: PieceDef, placement: Placement): WorldCell[] {
  return orientedCells(piece, placement.rotation).map((c) => ({
    x: c.cx + placement.x,
    y: c.cy + placement.y,
    kind: c.kind,
  }));
}

function catAt(cats: CatPos[], x: number, y: number): boolean {
  return cats.some((c) => c.x === x && c.y === y);
}

export interface PlacementError {
  reason: "out-of-bounds" | "overlap" | "panel-on-cat";
}

/**
 * Validate placing `piece` at `placement` on the board, given the placements of
 * every OTHER piece. Returns null when legal, otherwise the violated rule.
 */
export function validatePlacement(
  challenge: Challenge,
  piece: PieceDef,
  placement: Placement,
  others: { piece: PieceDef; placement: Placement }[],
): PlacementError | null {
  const cells = worldCells(piece, placement);

  // Rule: every cell must be inside the board.
  for (const cell of cells) {
    if (
      cell.x < 0 ||
      cell.y < 0 ||
      cell.x >= challenge.cols ||
      cell.y >= challenge.rows
    ) {
      return { reason: "out-of-bounds" };
    }
  }

  // Rule C: panel cells can never sit on top of a cat.
  for (const cell of cells) {
    if (cell.kind === "panel" && catAt(challenge.cats, cell.x, cell.y)) {
      return { reason: "panel-on-cat" };
    }
  }

  // Rule: pieces may not overlap each other.
  const occupied = new Set<string>();
  for (const other of others) {
    for (const cell of worldCells(other.piece, other.placement)) {
      occupied.add(`${cell.x},${cell.y}`);
    }
  }
  for (const cell of cells) {
    if (occupied.has(`${cell.x},${cell.y}`)) {
      return { reason: "overlap" };
    }
  }

  return null;
}

function pieceById(challenge: Challenge, id: string): PieceDef | undefined {
  return challenge.pieces.find((p) => p.id === id);
}

/** Build the "others" list for a given piece id from a placement map. */
export function otherPlacements(
  challenge: Challenge,
  placements: PlacementMap,
  exceptId: string,
): { piece: PieceDef; placement: Placement }[] {
  const result: { piece: PieceDef; placement: Placement }[] = [];
  for (const p of challenge.pieces) {
    if (p.id === exceptId) continue;
    const placement = placements[p.id];
    if (placement) result.push({ piece: p, placement });
  }
  return result;
}

/**
 * The puzzle is solved when every cat is covered by a box cell of some placed
 * piece (and, implicitly, all current placements are legal — which the game
 * enforces on every move).
 */
export function isSolved(challenge: Challenge, placements: PlacementMap): boolean {
  const boxes = new Set<string>();
  for (const piece of challenge.pieces) {
    const placement = placements[piece.id];
    if (!placement) continue;
    for (const cell of worldCells(piece, placement)) {
      if (cell.kind === "box") boxes.add(`${cell.x},${cell.y}`);
    }
  }
  return challenge.cats.every((cat) => boxes.has(`${cat.x},${cat.y}`));
}

/** Which cats are currently covered by a box (used for UI feedback). */
export function coveredCats(
  challenge: Challenge,
  placements: PlacementMap,
): boolean[] {
  const boxes = new Set<string>();
  for (const piece of challenge.pieces) {
    const placement = placements[piece.id];
    if (!placement) continue;
    for (const cell of worldCells(piece, placement)) {
      if (cell.kind === "box") boxes.add(`${cell.x},${cell.y}`);
    }
  }
  return challenge.cats.map((cat) => boxes.has(`${cat.x},${cat.y}`));
}

/** All legal placements (x, y, rotation) of a piece on an empty board. */
function candidatePlacements(
  challenge: Challenge,
  piece: PieceDef,
): Placement[] {
  const seen = new Set<string>();
  const out: Placement[] = [];
  for (let rotation = 0; rotation < 4; rotation++) {
    const cells = orientedCells(piece, rotation);
    // Skip duplicate orientations (e.g. symmetric pieces).
    const key = cells
      .map((c) => `${c.cx},${c.cy},${c.kind}`)
      .sort()
      .join("|");
    if (seen.has(`r${key}`)) continue;
    seen.add(`r${key}`);
    const maxX = Math.max(...cells.map((c) => c.cx));
    const maxY = Math.max(...cells.map((c) => c.cy));
    for (let y = 0; y + maxY < challenge.rows; y++) {
      for (let x = 0; x + maxX < challenge.cols; x++) {
        const placement = { x, y, rotation };
        if (validatePlacement(challenge, piece, placement, []) === null) {
          out.push(placement);
        }
      }
    }
  }
  return out;
}

/**
 * Brute-force solver. Returns a placement map that solves the challenge, or
 * null if no solution exists. Used by the in-game "Solve" helper and tests.
 */
export function solve(challenge: Challenge): PlacementMap | null {
  const pieces = challenge.pieces;
  const candidates = pieces.map((p) => candidatePlacements(challenge, p));
  const chosen: (Placement | null)[] = pieces.map(() => null);

  const search = (i: number): boolean => {
    if (i === pieces.length) {
      const map: PlacementMap = {};
      pieces.forEach((p, idx) => (map[p.id] = chosen[idx]));
      return isSolved(challenge, map);
    }
    for (const placement of candidates[i]) {
      const others = pieces
        .slice(0, i)
        .map((p, idx) => ({ piece: p, placement: chosen[idx]! }))
        .filter((o) => o.placement);
      if (validatePlacement(challenge, pieces[i], placement, others) === null) {
        chosen[i] = placement;
        if (search(i + 1)) return true;
        chosen[i] = null;
      }
    }
    return false;
  };

  return search(0) ? buildMap(challenge, chosen) : null;
}

function buildMap(challenge: Challenge, chosen: (Placement | null)[]): PlacementMap {
  const map: PlacementMap = {};
  challenge.pieces.forEach((p, idx) => (map[p.id] = chosen[idx]));
  return map;
}

/** Initial placement map for a challenge (applies any pre-placed pieces). */
export function initialPlacements(challenge: Challenge): PlacementMap {
  const map: PlacementMap = {};
  for (const p of challenge.pieces) {
    map[p.id] = challenge.start?.[p.id] ?? null;
  }
  return map;
}

export { pieceById };
