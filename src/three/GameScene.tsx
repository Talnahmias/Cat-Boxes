import { useEffect, useMemo, useRef, useState } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { Challenge, PieceDef, Placement, PlacementMap } from "../game/types";
import {
  coveredCats,
  orientedCells,
  otherPlacements,
  validatePlacement,
} from "../game/logic";

const LIFT = 0.45; // how high a selected/dragged piece floats

interface DragState {
  pieceId: string;
  grabIndex: number;
  rotation: number;
  origin: { x: number; y: number } | null;
  valid: boolean;
  prev: Placement | null;
  fromTray: boolean;
}

interface GameSceneProps {
  challenge: Challenge;
  placements: PlacementMap;
  trayRotation: Record<string, number>;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onCommit: (id: string, placement: Placement | null) => void;
  registerRotate: (fn: (() => void) | null) => void;
}

/** World position (centre) for a board cell. */
function cellToWorld(challenge: Challenge, col: number, row: number) {
  return new THREE.Vector3(
    col - (challenge.cols - 1) / 2,
    0,
    row - (challenge.rows - 1) / 2,
  );
}

export default function GameScene({
  challenge,
  placements,
  trayRotation,
  selectedId,
  onSelect,
  onCommit,
  registerRotate,
}: GameSceneProps) {
  const { camera, gl } = useThree();
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);
  dragRef.current = drag;

  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);
  const raycaster = useMemo(() => new THREE.Raycaster(), []);

  // Pieces currently sitting in the tray (not placed and not being dragged).
  const trayPieces = challenge.pieces.filter(
    (p) => !placements[p.id] && drag?.pieceId !== p.id,
  );

  const covered = coveredCats(challenge, placements);

  function clientToCell(clientX: number, clientY: number) {
    const rect = gl.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -(((clientY - rect.top) / rect.height) * 2 - 1),
    );
    raycaster.setFromCamera(ndc, camera);
    const point = new THREE.Vector3();
    if (!raycaster.ray.intersectPlane(plane, point)) return null;
    return {
      col: Math.round(point.x + (challenge.cols - 1) / 2),
      row: Math.round(point.z + (challenge.rows - 1) / 2),
    };
  }

  function computeOrigin(
    piece: PieceDef,
    grabIndex: number,
    rotation: number,
    col: number,
    row: number,
  ) {
    const oriented = orientedCells(piece, rotation);
    const grab = oriented[grabIndex] ?? oriented[0];
    return { x: col - grab.cx, y: row - grab.cy };
  }

  function evaluate(
    piece: PieceDef,
    grabIndex: number,
    rotation: number,
    cell: { col: number; row: number } | null,
  ): { origin: { x: number; y: number } | null; valid: boolean } {
    if (!cell) return { origin: null, valid: false };
    const origin = computeOrigin(piece, grabIndex, rotation, cell.col, cell.row);
    const placement = { ...origin, rotation };
    const err = validatePlacement(
      challenge,
      piece,
      placement,
      otherPlacements(challenge, placements, piece.id),
    );
    return { origin, valid: err === null };
  }

  /**
   * Tap-to-place: when a piece is selected, tapping a board cell drops it so
   * that its first box cell lands on the tapped square (if legal). This is the
   * primary, touch-friendly placement path; dragging also works.
   */
  function placeSelectedAt(col: number, row: number) {
    if (!selectedId) return;
    const piece = challenge.pieces.find((p) => p.id === selectedId);
    if (!piece) return;
    const placement = placements[piece.id];
    const rotation = placement ? placement.rotation : trayRotation[piece.id] ?? 0;
    const oriented = orientedCells(piece, rotation);
    const anchor = oriented.find((c) => c.kind === "box") ?? oriented[0];
    const origin = { x: col - anchor.cx, y: row - anchor.cy };
    const candidate = { ...origin, rotation };
    const err = validatePlacement(
      challenge,
      piece,
      candidate,
      otherPlacements(challenge, placements, piece.id),
    );
    if (err === null) onCommit(piece.id, candidate);
  }

  // A pointer gesture on a piece. A small movement threshold distinguishes a
  // tap (just selects the piece) from a drag (moves it). Listeners are attached
  // synchronously on pointer-down so quick taps can never get "stuck".
  const interactionRef = useRef<{
    piece: PieceDef;
    grabIndex: number;
    startX: number;
    startY: number;
    prev: Placement | null;
    rotation: number;
    dragging: boolean;
  } | null>(null);

  const moveImplRef = useRef<(e: PointerEvent) => void>(() => {});
  const upImplRef = useRef<() => void>(() => {});

  moveImplRef.current = (e: PointerEvent) => {
    const it = interactionRef.current;
    if (!it) return;
    if (!it.dragging) {
      const dist = Math.hypot(e.clientX - it.startX, e.clientY - it.startY);
      if (dist < 6) return; // still a tap
      it.dragging = true;
    }
    const cell = clientToCell(e.clientX, e.clientY);
    const { origin, valid } = evaluate(it.piece, it.grabIndex, it.rotation, cell);
    setDrag({
      pieceId: it.piece.id,
      grabIndex: it.grabIndex,
      rotation: it.rotation,
      origin,
      valid,
      prev: it.prev,
      fromTray: !it.prev,
    });
  };

  upImplRef.current = () => {
    window.removeEventListener("pointermove", stableMove);
    window.removeEventListener("pointerup", stableUp);
    window.removeEventListener("pointercancel", stableUp);
    const it = interactionRef.current;
    interactionRef.current = null;
    if (!it || !it.dragging) return; // a tap: selection already handled
    const cur = dragRef.current;
    if (cur && cur.origin && cur.valid) {
      onCommit(cur.pieceId, { ...cur.origin, rotation: cur.rotation });
    } else if (it.prev) {
      onCommit(it.piece.id, it.prev); // snap back to where it was
    }
    setDrag(null);
  };

  const stableMove = useMemo(
    () => (e: PointerEvent) => moveImplRef.current(e),
    [],
  );
  const stableUp = useMemo(() => () => upImplRef.current(), []);

  function beginInteraction(
    piece: PieceDef,
    grabIndex: number,
    clientX: number,
    clientY: number,
  ) {
    onSelect(piece.id);
    const prev = placements[piece.id] ?? null;
    interactionRef.current = {
      piece,
      grabIndex,
      startX: clientX,
      startY: clientY,
      prev,
      rotation: prev ? prev.rotation : trayRotation[piece.id] ?? 0,
      dragging: false,
    };
    window.addEventListener("pointermove", stableMove);
    window.addEventListener("pointerup", stableUp);
    window.addEventListener("pointercancel", stableUp);
  }

  useEffect(() => {
    return () => {
      window.removeEventListener("pointermove", stableMove);
      window.removeEventListener("pointerup", stableUp);
      window.removeEventListener("pointercancel", stableUp);
    };
  }, [stableMove, stableUp]);

  // Expose a rotate handler for the HUD button (rotates the selected piece).
  useEffect(() => {
    if (!selectedId) {
      registerRotate(null);
      return;
    }
    const piece = challenge.pieces.find((p) => p.id === selectedId)!;
    const rotate = () => {
      const cur = dragRef.current;
      if (cur && cur.pieceId === selectedId) {
        const rotation = (cur.rotation + 1) % 4;
        const cellGuess = cur.origin
          ? {
              col: orientedCells(piece, cur.rotation)[cur.grabIndex].cx + cur.origin.x,
              row: orientedCells(piece, cur.rotation)[cur.grabIndex].cy + cur.origin.y,
            }
          : null;
        const { origin, valid } = evaluate(piece, cur.grabIndex, rotation, cellGuess);
        setDrag({ ...cur, rotation, origin, valid });
        return;
      }
      const placement = placements[selectedId];
      if (placement) {
        const rotation = (placement.rotation + 1) % 4;
        const candidate = { ...placement, rotation };
        const err = validatePlacement(
          challenge,
          piece,
          candidate,
          otherPlacements(challenge, placements, selectedId),
        );
        if (err === null) onCommit(selectedId, candidate);
      } else {
        // In tray: just spin its display orientation.
        registerRotateTray(selectedId);
      }
    };
    registerRotate(rotate);
    return () => registerRotate(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, drag, placements, trayRotation]);

  // Helper that App provides via trayRotation setter through a custom event.
  function registerRotateTray(id: string) {
    window.dispatchEvent(new CustomEvent("rotate-tray", { detail: { id } }));
  }

  return (
    <group>
      <Lights />
      <BoardBase challenge={challenge} />
      <TrayPlatform challenge={challenge} count={trayPieces.length} />

      {/* Grid tiles */}
      {Array.from({ length: challenge.rows }).map((_, row) =>
        Array.from({ length: challenge.cols }).map((__, col) => {
          const pos = cellToWorld(challenge, col, row);
          return (
            <mesh
              key={`tile-${col}-${row}`}
              position={[pos.x, -0.05, pos.z]}
              receiveShadow
              onPointerDown={(e) => {
                e.stopPropagation();
                placeSelectedAt(col, row);
              }}
            >
              <boxGeometry args={[0.94, 0.1, 0.94]} />
              <meshStandardMaterial
                color={(col + row) % 2 === 0 ? "#3a2a5e" : "#332550"}
              />
            </mesh>
          );
        }),
      )}

      {/* Cats */}
      {challenge.cats.map((cat, i) => {
        const pos = cellToWorld(challenge, cat.x, cat.y);
        return <Cat key={`cat-${i}`} position={pos} happy={covered[i]} index={i} />;
      })}

      {/* Placed pieces */}
      {challenge.pieces.map((piece) => {
        const placement = placements[piece.id];
        if (!placement || drag?.pieceId === piece.id) return null;
        return (
          <PieceMesh
            key={`placed-${piece.id}`}
            challenge={challenge}
            piece={piece}
            origin={{ x: placement.x, y: placement.y }}
            rotation={placement.rotation}
            lifted={selectedId === piece.id}
            state="placed"
            onGrab={(grabIndex, e) =>
              beginInteraction(piece, grabIndex, e.clientX, e.clientY)
            }
          />
        );
      })}

      {/* Tray pieces */}
      {trayPieces.map((piece, slot) => (
        <TrayPiece
          key={`tray-${piece.id}`}
          challenge={challenge}
          piece={piece}
          slot={slot}
          total={trayPieces.length}
          rotation={trayRotation[piece.id] ?? 0}
          lifted={selectedId === piece.id}
          onGrab={(grabIndex, e) =>
            beginInteraction(piece, grabIndex, e.clientX, e.clientY)
          }
        />
      ))}

      {/* Dragged ghost piece */}
      {drag &&
        (() => {
          const piece = challenge.pieces.find((p) => p.id === drag.pieceId)!;
          const origin = drag.origin ?? { x: 0, y: 0 };
          return (
            <PieceMesh
              challenge={challenge}
              piece={piece}
              origin={origin}
              rotation={drag.rotation}
              lifted
              state={drag.valid ? "valid" : "invalid"}
            />
          );
        })()}
    </group>
  );
}

function Lights() {
  return (
    <>
      <ambientLight intensity={0.7} />
      <hemisphereLight args={["#fff0e0", "#221133", 0.6]} />
      <directionalLight
        position={[6, 12, 6]}
        intensity={1.1}
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <pointLight position={[-6, 6, -4]} intensity={0.5} color="#ff8c42" />
    </>
  );
}

function BoardBase({ challenge }: { challenge: Challenge }) {
  const w = challenge.cols + 0.5;
  const d = challenge.rows + 0.5;
  return (
    <mesh position={[0, -0.35, 0]} receiveShadow>
      <boxGeometry args={[w, 0.5, d]} />
      <meshStandardMaterial color="#241640" />
    </mesh>
  );
}

function TrayPlatform({
  challenge,
  count,
}: {
  challenge: Challenge;
  count: number;
}) {
  if (count === 0) return null;
  const z = challenge.rows / 2 + 1.8;
  const w = Math.max(challenge.cols + 1, count * 2.4);
  return (
    <mesh position={[0, -0.4, z]} receiveShadow>
      <boxGeometry args={[w, 0.3, 2.6]} />
      <meshStandardMaterial color="#1c1235" />
    </mesh>
  );
}

interface PieceMeshProps {
  challenge: Challenge;
  piece: PieceDef;
  origin: { x: number; y: number };
  rotation: number;
  lifted: boolean;
  state: "placed" | "valid" | "invalid";
  onGrab?: (grabIndex: number, e: PointerEvent) => void;
}

function PieceMesh({
  challenge,
  piece,
  origin,
  rotation,
  lifted,
  state,
  onGrab,
}: PieceMeshProps) {
  const cells = orientedCells(piece, rotation);
  const y = lifted ? LIFT : 0;
  return (
    <group>
      {cells.map((cell, idx) => {
        const pos = cellToWorld(challenge, cell.cx + origin.x, cell.cy + origin.y);
        return (
          <group
            key={`${piece.id}-${idx}`}
            position={[pos.x, y, pos.z]}
            onPointerDown={(e) => {
              if (!onGrab) return;
              e.stopPropagation();
              onGrab(idx, e.nativeEvent as PointerEvent);
            }}
          >
            {cell.kind === "box" ? (
              <CardboardBox color={piece.color} state={state} />
            ) : (
              <Panel color={piece.color} state={state} />
            )}
          </group>
        );
      })}
    </group>
  );
}

function tintFor(state: PieceMeshProps["state"], base: string) {
  if (state === "valid") return "#5cff9d";
  if (state === "invalid") return "#ff5c6a";
  return base;
}

function CardboardBox({
  color,
  state,
}: {
  color: string;
  state: PieceMeshProps["state"];
}) {
  const rim = tintFor(state, color);
  const wall = "#c89a5b";
  const opacity = state === "placed" ? 0.92 : 0.6;
  return (
    <group>
      {/* base */}
      <mesh position={[0, 0.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.84, 0.1, 0.84]} />
        <meshStandardMaterial color={wall} transparent opacity={opacity} />
      </mesh>
      {/* four walls */}
      {[
        [0, 0.36],
        [0, -0.36],
      ].map(([x, z], i) => (
        <mesh key={`wz-${i}`} position={[x, 0.28, z]} castShadow>
          <boxGeometry args={[0.84, 0.46, 0.12]} />
          <meshStandardMaterial color={wall} transparent opacity={opacity} />
        </mesh>
      ))}
      {[
        [0.36, 0],
        [-0.36, 0],
      ].map(([x, z], i) => (
        <mesh key={`wx-${i}`} position={[x, 0.28, z]} castShadow>
          <boxGeometry args={[0.12, 0.46, 0.84]} />
          <meshStandardMaterial color={wall} transparent opacity={opacity} />
        </mesh>
      ))}
      {/* coloured rim to identify the piece */}
      <mesh position={[0, 0.52, 0]}>
        <boxGeometry args={[0.86, 0.06, 0.86]} />
        <meshStandardMaterial
          color={rim}
          emissive={rim}
          emissiveIntensity={state === "placed" ? 0.2 : 0.5}
        />
      </mesh>
    </group>
  );
}

function Panel({
  color,
  state,
}: {
  color: string;
  state: PieceMeshProps["state"];
}) {
  const c = tintFor(state, color);
  return (
    <mesh position={[0, 0.12, 0]} castShadow>
      <boxGeometry args={[0.86, 0.18, 0.86]} />
      <meshStandardMaterial
        color={c}
        transparent
        opacity={state === "placed" ? 0.55 : 0.45}
        emissive={c}
        emissiveIntensity={0.15}
      />
    </mesh>
  );
}

function Cat({
  position,
  happy,
  index,
}: {
  position: THREE.Vector3;
  happy: boolean;
  index: number;
}) {
  const palette = ["#9aa0a6", "#d9a066", "#3b3b3b", "#e8e2d6", "#caa0c8"];
  const fur = palette[index % palette.length];
  return (
    <group position={[position.x, 0.05, position.z]}>
      {/* body */}
      <mesh position={[0, 0.16, 0]} castShadow>
        <sphereGeometry args={[0.22, 18, 18]} />
        <meshStandardMaterial color={fur} />
      </mesh>
      {/* head */}
      <mesh position={[0, 0.42, 0.02]} castShadow>
        <sphereGeometry args={[0.17, 18, 18]} />
        <meshStandardMaterial color={fur} />
      </mesh>
      {/* ears */}
      {[-0.1, 0.1].map((x, i) => (
        <mesh key={i} position={[x, 0.58, 0.02]} rotation={[0, 0, x > 0 ? -0.3 : 0.3]}>
          <coneGeometry args={[0.06, 0.13, 8]} />
          <meshStandardMaterial color={fur} />
        </mesh>
      ))}
      {/* eyes */}
      {[-0.06, 0.06].map((x, i) => (
        <mesh key={`eye-${i}`} position={[x, 0.45, 0.16]}>
          <sphereGeometry args={[0.025, 8, 8]} />
          <meshStandardMaterial color="#10131a" />
        </mesh>
      ))}
      {/* tail */}
      <mesh position={[0, 0.18, -0.22]} rotation={[0.7, 0, 0]}>
        <cylinderGeometry args={[0.03, 0.03, 0.3, 8]} />
        <meshStandardMaterial color={fur} />
      </mesh>
      {happy && (
        <mesh position={[0, 0.78, 0]}>
          <sphereGeometry args={[0.05, 8, 8]} />
          <meshStandardMaterial color="#ffe066" emissive="#ffd000" emissiveIntensity={1} />
        </mesh>
      )}
    </group>
  );
}

interface TrayPieceProps {
  challenge: Challenge;
  piece: PieceDef;
  slot: number;
  total: number;
  rotation: number;
  lifted: boolean;
  onGrab: (grabIndex: number, e: PointerEvent) => void;
}

function TrayPiece({
  challenge,
  piece,
  slot,
  total,
  rotation,
  lifted,
  onGrab,
}: TrayPieceProps) {
  const cells = orientedCells(piece, rotation);
  const maxX = Math.max(...cells.map((c) => c.cx));
  const maxY = Math.max(...cells.map((c) => c.cy));
  const spacing = 2.4;
  const baseX = (slot - (total - 1) / 2) * spacing;
  const baseZ = challenge.rows / 2 + 1.8;
  const y = lifted ? LIFT : 0.05;
  return (
    <group>
      {cells.map((cell, idx) => (
        <group
          key={`${piece.id}-tray-${idx}`}
          position={[
            baseX + (cell.cx - maxX / 2) * 0.62,
            y,
            baseZ + (cell.cy - maxY / 2) * 0.62,
          ]}
          scale={0.62}
          onPointerDown={(e) => {
            e.stopPropagation();
            onGrab(idx, e.nativeEvent as PointerEvent);
          }}
        >
          {cell.kind === "box" ? (
            <CardboardBox color={piece.color} state="placed" />
          ) : (
            <Panel color={piece.color} state="placed" />
          )}
        </group>
      ))}
    </group>
  );
}
