export type CellKind = "box" | "panel";

/** A single cell of a puzzle piece, in the piece's own local coordinates. */
export interface PieceCell {
  /** Column offset within the piece's local bounding box (before rotation). */
  cx: number;
  /** Row offset within the piece's local bounding box (before rotation). */
  cy: number;
  /**
   * "box" cells are open cardboard boxes: they may be placed on empty squares
   * OR on top of a cat. "panel" cells are the solid parts of the transparent
   * sheet and may NEVER cover a cat.
   */
  kind: CellKind;
}

/** Static definition of a puzzle piece (a transparent sheet with boxes). */
export interface PieceDef {
  id: string;
  /** Display name, e.g. "Orange". */
  name: string;
  /** Hex color used for the sheet / boxes. */
  color: string;
  cells: PieceCell[];
}

/** Where a piece currently sits. `null` means it is in the tray (off board). */
export interface Placement {
  /** Board column of the piece's local origin. */
  x: number;
  /** Board row of the piece's local origin. */
  y: number;
  /** Rotation in quarter turns clockwise: 0, 1, 2, 3. */
  rotation: number;
}

export interface CatPos {
  x: number;
  y: number;
}

export interface Challenge {
  id: string;
  name: string;
  difficulty: "Starter" | "Junior" | "Expert" | "Master";
  cols: number;
  rows: number;
  cats: CatPos[];
  /** Pieces available for this challenge. */
  pieces: PieceDef[];
  /**
   * Optional pre-placed pieces that the challenge starts with (keyed by piece
   * id). Pieces not listed here begin in the tray.
   */
  start?: Record<string, Placement>;
  /** Minimum number of moves for the official shortest solution (flavour). */
  minMoves?: number;
}

/** Runtime placements keyed by piece id; missing id => piece is in the tray. */
export type PlacementMap = Record<string, Placement | null>;
