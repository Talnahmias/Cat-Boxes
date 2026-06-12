import type { Challenge, PieceDef } from "./types";

// Reusable piece colours.
const ORANGE = "#ff8c42";
const TEAL = "#2ec4b6";
const PURPLE = "#9b5de5";
const PINK = "#ff6b9d";
const YELLOW = "#ffd166";

/**
 * Pieces are transparent sheets. `box` cells are open cardboard boxes (the only
 * cells allowed on top of a cat); `panel` cells are the solid sheet and may not
 * cover a cat. Local coordinates use (cx = column, cy = row), origin top-left.
 */

// --- Starter pieces (small, used by the tutorial challenge) -----------------
const S_ORANGE: PieceDef = {
  id: "s-orange",
  name: "Orange",
  color: ORANGE,
  cells: [
    { cx: 0, cy: 0, kind: "box" },
    { cx: 1, cy: 0, kind: "panel" },
  ],
};
const S_PURPLE: PieceDef = {
  id: "s-purple",
  name: "Purple",
  color: PURPLE,
  cells: [{ cx: 0, cy: 0, kind: "box" }],
};
const S_TEAL: PieceDef = {
  id: "s-teal",
  name: "Teal",
  color: TEAL,
  cells: [
    { cx: 0, cy: 0, kind: "panel" },
    { cx: 0, cy: 1, kind: "box" },
  ],
};

// --- Junior pieces (used by the 4x4 challenge) ------------------------------
const J_ORANGE: PieceDef = {
  id: "j-orange",
  name: "Orange",
  color: ORANGE,
  cells: [
    { cx: 0, cy: 0, kind: "box" },
    { cx: 1, cy: 0, kind: "panel" },
    { cx: 0, cy: 1, kind: "panel" },
  ],
};
const J_TEAL: PieceDef = {
  id: "j-teal",
  name: "Teal",
  color: TEAL,
  cells: [
    { cx: 0, cy: 0, kind: "panel" },
    { cx: 1, cy: 0, kind: "box" },
    { cx: 1, cy: 1, kind: "panel" },
  ],
};
const J_PURPLE: PieceDef = {
  id: "j-purple",
  name: "Purple",
  color: PURPLE,
  cells: [
    { cx: 1, cy: 0, kind: "box" },
    { cx: 1, cy: 1, kind: "panel" },
    { cx: 0, cy: 1, kind: "box" },
  ],
};
const J_PINK: PieceDef = {
  id: "j-pink",
  name: "Pink",
  color: PINK,
  cells: [
    { cx: 0, cy: 0, kind: "box" },
    { cx: 1, cy: 0, kind: "panel" },
    { cx: 0, cy: 1, kind: "panel" },
  ],
};

// --- Expert pieces (used by the 5x5 challenge) ------------------------------
const E_ORANGE: PieceDef = {
  id: "e-orange",
  name: "Orange",
  color: ORANGE,
  cells: [
    { cx: 0, cy: 0, kind: "box" },
    { cx: 1, cy: 0, kind: "panel" },
    { cx: 2, cy: 0, kind: "box" },
  ],
};
const E_TEAL: PieceDef = {
  id: "e-teal",
  name: "Teal",
  color: TEAL,
  cells: [
    { cx: 0, cy: 0, kind: "panel" },
    { cx: 0, cy: 1, kind: "box" },
    { cx: 1, cy: 1, kind: "panel" },
  ],
};
const E_PURPLE: PieceDef = {
  id: "e-purple",
  name: "Purple",
  color: PURPLE,
  cells: [
    { cx: 0, cy: 0, kind: "box" },
    { cx: 1, cy: 0, kind: "panel" },
    { cx: 1, cy: 1, kind: "box" },
  ],
};
const E_YELLOW: PieceDef = {
  id: "e-yellow",
  name: "Yellow",
  color: YELLOW,
  cells: [
    { cx: 0, cy: 1, kind: "panel" },
    { cx: 1, cy: 1, kind: "box" },
    { cx: 1, cy: 0, kind: "panel" },
  ],
};

export const CHALLENGES: Challenge[] = [
  {
    id: "starter",
    name: "First Nap",
    difficulty: "Starter",
    cols: 3,
    rows: 3,
    cats: [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
      { x: 2, y: 2 },
    ],
    pieces: [S_ORANGE, S_PURPLE, S_TEAL],
    // Two pieces are pre-placed; drop the Teal piece to cover the last cat.
    start: {
      "s-orange": { x: 0, y: 0, rotation: 0 },
      "s-purple": { x: 1, y: 1, rotation: 0 },
    },
    minMoves: 1,
  },
  {
    id: "junior",
    name: "Four Corners",
    difficulty: "Junior",
    cols: 4,
    rows: 4,
    cats: [
      { x: 0, y: 0 },
      { x: 3, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 2 },
      { x: 2, y: 2 },
    ],
    pieces: [J_ORANGE, J_TEAL, J_PURPLE, J_PINK],
    minMoves: 4,
  },
  {
    id: "expert",
    name: "Tight Squeeze",
    difficulty: "Expert",
    cols: 5,
    rows: 5,
    cats: [
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      { x: 1, y: 2 },
      { x: 3, y: 2 },
      { x: 2, y: 3 },
    ],
    pieces: [E_ORANGE, E_TEAL, E_PURPLE, E_YELLOW],
    minMoves: 5,
  },
];

export function getChallenge(id: string): Challenge {
  const found = CHALLENGES.find((c) => c.id === id);
  if (!found) throw new Error(`Unknown challenge: ${id}`);
  return found;
}
