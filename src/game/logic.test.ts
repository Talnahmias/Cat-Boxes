import { describe, expect, it } from "vitest";
import { CHALLENGES, getChallenge } from "./challenges";
import {
  coveredCats,
  isSolved,
  orientedCells,
  rotateCell,
  solve,
  validatePlacement,
  worldCells,
} from "./logic";
import type { PieceDef } from "./types";

const L_PIECE: PieceDef = {
  id: "test-l",
  name: "L",
  color: "#fff",
  cells: [
    { cx: 0, cy: 0, kind: "box" },
    { cx: 1, cy: 0, kind: "panel" },
    { cx: 0, cy: 1, kind: "panel" },
  ],
};

describe("rotateCell", () => {
  it("rotates 90deg clockwise around origin", () => {
    expect(rotateCell({ cx: 1, cy: 0, kind: "box" }, 1)).toEqual({
      cx: 0,
      cy: 1,
      kind: "box",
    });
  });

  it("is identity after four quarter turns", () => {
    const c = { cx: 2, cy: 3, kind: "panel" as const };
    expect(rotateCell(c, 4)).toEqual(c);
  });
});

describe("orientedCells", () => {
  it("normalises so min coords are zero", () => {
    const cells = orientedCells(L_PIECE, 1);
    expect(Math.min(...cells.map((c) => c.cx))).toBe(0);
    expect(Math.min(...cells.map((c) => c.cy))).toBe(0);
    expect(cells).toHaveLength(3);
  });
});

describe("validatePlacement", () => {
  const challenge = getChallenge("junior");

  it("rejects placements off the board", () => {
    const err = validatePlacement(
      challenge,
      L_PIECE,
      { x: 3, y: 3, rotation: 0 },
      [],
    );
    expect(err?.reason).toBe("out-of-bounds");
  });

  it("rejects a panel cell on top of a cat", () => {
    // Junior cat at (1,1); L panel at local (1,0) lands on (1,1) from x0,y1.
    const err = validatePlacement(
      challenge,
      L_PIECE,
      { x: 0, y: 1, rotation: 0 },
      [],
    );
    expect(err?.reason).toBe("panel-on-cat");
  });

  it("allows a box cell on top of a cat", () => {
    // Box at local (0,0) lands on cat (0,0).
    const err = validatePlacement(
      challenge,
      L_PIECE,
      { x: 0, y: 0, rotation: 0 },
      [],
    );
    expect(err).toBeNull();
  });

  it("rejects overlapping pieces", () => {
    const other = { piece: L_PIECE, placement: { x: 0, y: 0, rotation: 0 } };
    const err = validatePlacement(
      challenge,
      { ...L_PIECE, id: "other" },
      { x: 0, y: 0, rotation: 0 },
      [other],
    );
    expect(err?.reason).toBe("overlap");
  });
});

describe("worldCells", () => {
  it("translates oriented cells by the placement", () => {
    const cells = worldCells(L_PIECE, { x: 2, y: 1, rotation: 0 });
    expect(cells).toContainEqual({ x: 2, y: 1, kind: "box" });
    expect(cells).toContainEqual({ x: 3, y: 1, kind: "panel" });
    expect(cells).toContainEqual({ x: 2, y: 2, kind: "panel" });
  });
});

describe("isSolved / coveredCats", () => {
  it("reports unsolved when cats are uncovered", () => {
    const challenge = getChallenge("junior");
    expect(isSolved(challenge, {})).toBe(false);
    expect(coveredCats(challenge, {}).every((c) => c === false)).toBe(true);
  });
});

describe("solver / challenge data", () => {
  it.each(CHALLENGES.map((c) => c.id))(
    "challenge '%s' has at least one valid solution",
    (id) => {
      const challenge = getChallenge(id);
      const solution = solve(challenge);
      expect(solution).not.toBeNull();
      expect(isSolved(challenge, solution!)).toBe(true);

      // Every placement in the solution must itself be legal.
      for (const piece of challenge.pieces) {
        const placement = solution![piece.id];
        expect(placement).not.toBeNull();
        const others = challenge.pieces
          .filter((p) => p.id !== piece.id)
          .map((p) => ({ piece: p, placement: solution![p.id]! }));
        expect(
          validatePlacement(challenge, piece, placement!, others),
        ).toBeNull();
      }
    },
  );

  it("starter challenge is solved by placing the final tray piece", () => {
    const challenge = getChallenge("starter");
    const solution = solve(challenge)!;
    expect(isSolved(challenge, solution)).toBe(true);
  });
});
