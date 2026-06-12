import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import GameScene from "./three/GameScene";
import { CHALLENGES, getChallenge } from "./game/challenges";
import { initialPlacements, isSolved, solve } from "./game/logic";
import type { Placement, PlacementMap } from "./game/types";

function CameraRig({ size }: { size: number }) {
  const { camera } = useThree();
  useEffect(() => {
    const dist = 5 + size * 1.45;
    camera.position.set(0, dist * 0.95, dist);
    camera.lookAt(0, 0, size * 0.35);
    camera.updateProjectionMatrix();
  }, [camera, size]);
  return null;
}

export default function App() {
  const [challengeId, setChallengeId] = useState(CHALLENGES[0].id);
  const challenge = useMemo(() => getChallenge(challengeId), [challengeId]);

  const [placements, setPlacements] = useState<PlacementMap>(() =>
    initialPlacements(challenge),
  );
  const [trayRotation, setTrayRotation] = useState<Record<string, number>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [moves, setMoves] = useState(0);

  const rotateFnRef = useRef<(() => void) | null>(null);

  const solved = useMemo(
    () => isSolved(challenge, placements),
    [challenge, placements],
  );

  const resetChallenge = useCallback(
    (id: string) => {
      const c = getChallenge(id);
      setChallengeId(id);
      setPlacements(initialPlacements(c));
      setTrayRotation({});
      setSelectedId(null);
      setMoves(0);
    },
    [],
  );

  const handleCommit = useCallback(
    (id: string, placement: Placement | null) => {
      setPlacements((prev) => {
        const before = prev[id];
        const changed =
          (before?.x ?? null) !== (placement?.x ?? null) ||
          (before?.y ?? null) !== (placement?.y ?? null) ||
          (before?.rotation ?? null) !== (placement?.rotation ?? null);
        if (changed) setMoves((m) => m + 1);
        return { ...prev, [id]: placement };
      });
    },
    [],
  );

  // Tray rotation requests bubble up from the scene via a custom event.
  useEffect(() => {
    const handler = (e: Event) => {
      const id = (e as CustomEvent).detail.id as string;
      setTrayRotation((prev) => ({ ...prev, [id]: ((prev[id] ?? 0) + 1) % 4 }));
    };
    window.addEventListener("rotate-tray", handler);
    return () => window.removeEventListener("rotate-tray", handler);
  }, []);

  const registerRotate = useCallback((fn: (() => void) | null) => {
    rotateFnRef.current = fn;
  }, []);

  const advanceChallenge = useCallback(() => {
    const i = CHALLENGES.findIndex((c) => c.id === challengeId);
    const next = CHALLENGES[(i + 1) % CHALLENGES.length];
    resetChallenge(next.id);
  }, [challengeId, resetChallenge]);

  const handleSolve = useCallback(() => {
    const solution = solve(challenge);
    if (solution) {
      setPlacements(solution);
      setSelectedId(null);
    }
  }, [challenge]);

  const onBackgroundDown = useCallback(() => setSelectedId(null), []);

  return (
    <div className="app">
      <div className="scene">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ fov: 45, near: 0.1, far: 100 }}
          onPointerMissed={onBackgroundDown}
        >
          <color attach="background" args={["#1b1033"]} />
          <fog attach="fog" args={["#1b1033", 18, 38]} />
          <CameraRig size={Math.max(challenge.cols, challenge.rows)} />
          <GameScene
            challenge={challenge}
            placements={placements}
            trayRotation={trayRotation}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onCommit={handleCommit}
            registerRotate={registerRotate}
          />
        </Canvas>
      </div>

      <div className="topbar">
        <div className="title">
          Cats <span>&amp;</span> Boxes
        </div>
        <div className="challenge-info">
          <b>{challenge.name}</b>
          <br />
          {challenge.difficulty} · {challenge.cats.length} cats · best{" "}
          {challenge.minMoves} · moves {moves}
        </div>
      </div>

      <div className="hint">
        {selectedId
          ? "Drag to move · tap Rotate · drop a box on every cat"
          : "Tap a piece, then drag a box onto each cat"}
      </div>

      <div className="controls">
        <button className="btn" onClick={() => setPickerOpen(true)}>
          Challenges
        </button>
        <button
          className="btn secondary"
          disabled={!selectedId}
          onClick={() => rotateFnRef.current?.()}
        >
          ⟳ Rotate
        </button>
        <button className="btn" onClick={() => resetChallenge(challengeId)}>
          Reset
        </button>
        <button className="btn" onClick={handleSolve}>
          Solve
        </button>
      </div>

      {pickerOpen && (
        <div className="sheet-backdrop" onClick={() => setPickerOpen(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h2>Choose a Challenge</h2>
            <div className="challenge-list">
              {CHALLENGES.map((c) => (
                <div
                  key={c.id}
                  className={`challenge-card ${
                    c.id === challengeId ? "active" : ""
                  }`}
                  onClick={() => {
                    resetChallenge(c.id);
                    setPickerOpen(false);
                  }}
                >
                  <div>
                    <div>
                      <b>{c.name}</b>
                    </div>
                    <div className="meta">
                      {c.cols}×{c.rows} board · {c.cats.length} cats ·{" "}
                      {c.pieces.length} pieces
                    </div>
                  </div>
                  <span className="pill">{c.difficulty}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {solved && !pickerOpen && (
        <div className="win" onClick={() => setPickerOpen(true)}>
          <h2>😻 Purrfect!</h2>
          <p>
            All cats are cosy in {challenge.name} — solved in {moves} moves.
          </p>
          <button
            className="btn primary"
            onClick={(e) => {
              e.stopPropagation();
              advanceChallenge();
            }}
          >
            Next Challenge
          </button>
        </div>
      )}
    </div>
  );
}
