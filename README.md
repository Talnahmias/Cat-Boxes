# Cats & Boxes

A 3D, mobile-first puzzle game inspired by the SmartGames **Cats & Boxes** board
game. Slide transparent puzzle pieces around the board until every cat is tucked
inside an open cardboard box.

Built with **Vite + React + TypeScript** and **Three.js**
(`@react-three/fiber` / `@react-three/drei`).

## How to play

- Cats sit at fixed spots on the board.
- Each puzzle piece is a transparent sheet of **box** cells (open cardboard
  boxes) and **panel** cells (the solid sheet).
- **Box** cells may be placed on top of a cat; **panel** cells may not.
- Pieces can be rotated, can't overlap, and must stay on the board.
- You win when **every cat is covered by a box**.

### Controls

- **Tap a piece** to select it, then **tap a board square** to drop its box.
- **Drag** a piece to move it; **Rotate** spins the selected piece.
- **Challenges** to switch puzzles, **Reset** to restart, **Solve** to reveal a
  solution.

## Development

```bash
npm install      # install dependencies
npm run dev      # start the dev server at http://localhost:5173
npm run lint     # eslint
npm test         # run unit tests (vitest)
npm run build    # type-check + production build
```

## Packaging for mobile

The game is a responsive, touch-first web app, so it can be wrapped for app
stores with a WebView shell such as [Capacitor](https://capacitorjs.com/)
(`npm run build` produces the static bundle in `dist/`).
