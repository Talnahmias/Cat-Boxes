# Cats & Boxes

A 3D, mobile-first puzzle game (inspired by the SmartGames "Cats & Boxes" board
game). Players drop transparent puzzle pieces so that every cat ends up inside
an open cardboard box.

Stack: **Vite + React + TypeScript + Three.js** (`@react-three/fiber`,
`@react-three/drei`). It is a single web app — there is no backend.

## Project layout

- `src/game/` — framework-agnostic game logic and data.
  - `types.ts` — pieces, placements, challenges.
  - `logic.ts` — rotation, placement validation, win detection, brute-force `solve()`.
  - `challenges.ts` — challenge definitions.
  - `logic.test.ts` — unit tests (also assert every challenge is solvable).
- `src/three/GameScene.tsx` — the 3D scene and all pointer/drag interaction.
- `src/App.tsx` — top-level state, HUD, challenge picker, win overlay.

## Commands

Scripts live in `package.json`:

- Dev server: `npm run dev` (Vite, http://localhost:5173, bound to `0.0.0.0`).
- Lint: `npm run lint`
- Tests: `npm test` (vitest, run-once) or `npm run test:watch`
- Production build: `npm run build` (runs `tsc --noEmit` then `vite build`)

## Cursor Cloud specific instructions

- The update script only runs `npm install`. Start the app yourself with
  `npm run dev`; do not add server startup to the update script.
- This is a GUI app — verify changes in the browser. The reliable placement
  interaction for automated/manual testing is **tap a piece to select it, then
  tap a board square** (drag-to-move also works but is hard to land precisely in
  the 3D perspective view). The **Solve** button instantly produces a winning
  arrangement and is the quickest way to reach/confirm the win state.
- New `Challenge`s added to `src/game/challenges.ts` are automatically checked
  for solvability by `logic.test.ts`; run `npm test` after editing challenges or
  the win/validation logic.
- The board/tray geometry is centered on the origin; cats and pieces are placed
  via grid `(col, row)` mapped to world coordinates in `GameScene.tsx`
  (`cellToWorld`). Rotation is in quarter-turns (0–3).
