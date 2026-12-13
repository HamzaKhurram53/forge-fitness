"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

// Animated SVG exercise demonstrations — one reusable movement-pattern
// scene per demo key in src/lib/exercises.ts. Clean line figure (white),
// equipment in steel, target muscle highlighted in forge orange.
// Animation is pure CSS transforms (see .dm-* in globals.css), ~2.4s per
// rep with a hold at the peak; paused off-screen via IntersectionObserver
// and fully static under prefers-reduced-motion.

const FIG = "#eef3f6";
const STEEL = "#9fb0bc";
const ORANGE = "#ff8a2a";
const CYAN = "#38c6d9";
const DIM = "#3d5566";

type P = [number, number];

function Seg({ a, b, c = FIG, w = 5 }: { a: P; b: P; c?: string; w?: number }) {
  return <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={c} strokeWidth={w} strokeLinecap="round" />;
}
function Head({ c }: { c: P }) {
  return <circle cx={c[0]} cy={c[1]} r={6.5} fill={FIG} />;
}
function Dot({ c, col = FIG }: { c: P; col?: string }) {
  return <circle cx={c[0]} cy={c[1]} r={3.2} fill={col} />;
}
function Floor({ y = 106 }: { y?: number }) {
  return (
    <g stroke={DIM} strokeWidth={2} strokeLinecap="round">
      <line x1={12} y1={y} x2={148} y2={y} />
      {[28, 52, 76, 100, 124].map((x) => (
        <line key={x} x1={x} y1={y} x2={x - 5} y2={y + 5} />
      ))}
    </g>
  );
}
// Barbell seen end-on (side view): plate ring + hub.
function Plate({ c, r = 11 }: { c: P; r?: number }) {
  return (
    <g>
      <circle cx={c[0]} cy={c[1]} r={r} fill="none" stroke={STEEL} strokeWidth={4} />
      <circle cx={c[0]} cy={c[1]} r={2.4} fill={STEEL} />
    </g>
  );
}
// Dumbbell in hand; vertical = plates above/below grip, horizontal = either side.
function DB({ c, vert = true }: { c: P; vert?: boolean }) {
  return vert ? (
    <g stroke={STEEL} strokeWidth={4} strokeLinecap="round">
      <line x1={c[0]} y1={c[1] - 8} x2={c[0]} y2={c[1] + 8} />
      <line x1={c[0] - 5} y1={c[1] - 8} x2={c[0] + 5} y2={c[1] - 8} />
      <line x1={c[0] - 5} y1={c[1] + 8} x2={c[0] + 5} y2={c[1] + 8} />
    </g>
  ) : (
    <g stroke={STEEL} strokeWidth={4} strokeLinecap="round">
      <line x1={c[0] - 8} y1={c[1]} x2={c[0] + 8} y2={c[1]} />
      <line x1={c[0] - 8} y1={c[1] - 5} x2={c[0] - 8} y2={c[1] + 5} />
      <line x1={c[0] + 8} y1={c[1] - 5} x2={c[0] + 8} y2={c[1] + 5} />
    </g>
  );
}
function Bench({ x = 36, y = 80, w = 72 }: { x?: number; y?: number; w?: number }) {
  return (
    <g stroke={STEEL} strokeWidth={4} strokeLinecap="round">
      <line x1={x} y1={y} x2={x + w} y2={y} strokeWidth={6} />
      <line x1={x + 10} y1={y} x2={x + 10} y2={106} />
      <line x1={x + w - 10} y1={y} x2={x + w - 10} y2={106} />
    </g>
  );
}
function Tower({ x, pulleyY = 18 }: { x: number; pulleyY?: number }) {
  return (
    <g stroke={STEEL} strokeWidth={4} strokeLinecap="round">
      <line x1={x} y1={12} x2={x} y2={106} />
      <line x1={x - 8} y1={106} x2={x + 8} y2={106} />
      <circle cx={x} cy={pulleyY} r={3.5} fill={CYAN} stroke="none" />
    </g>
  );
}
function Cable({ a, b }: { a: P; b: P }) {
  return <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={CYAN} strokeWidth={2} strokeDasharray="3 3" />;
}

// Animation wrappers. Angles/origins are in viewBox coordinates; the base
// drawing is the start pose (a0 / 0,0), keyframes move to a1 / x1,y1,
// hold briefly, and return. See globals.css .dm-*.
function Rot({ o, a0 = 0, a1, dur, children }: { o: P; a0?: number; a1: number; dur?: number; children: ReactNode }) {
  const style = {
    transformOrigin: `${o[0]}px ${o[1]}px`,
    "--a0": `${a0}deg`,
    "--a1": `${a1}deg`,
    ...(dur ? { "--dur": `${dur}s` } : {}),
  } as CSSProperties;
  return (
    <g className="dm dm-rot" style={style}>
      {children}
    </g>
  );
}
function Mov({ x1 = 0, y1 = 0, dur, children }: { x1?: number; y1?: number; dur?: number; children: ReactNode }) {
  const style = {
    "--x1": `${x1}px`,
    "--y1": `${y1}px`,
    ...(dur ? { "--dur": `${dur}s` } : {}),
  } as CSSProperties;
  return (
    <g className="dm dm-mov" style={style}>
      {children}
    </g>
  );
}
// Cable that stretches/swings from a fixed pulley to a moving handle.
function Cab({ o, a1 = 0, s1 = 1, children }: { o: P; a1?: number; s1?: number; children: ReactNode }) {
  const style = {
    transformOrigin: `${o[0]}px ${o[1]}px`,
    "--a1": `${a1}deg`,
    "--s1": s1,
  } as CSSProperties;
  return (
    <g className="dm dm-cab" style={style}>
      {children}
    </g>
  );
}

// Front-view standing figure scaffold (head/torso/legs); arms drawn per scene.
function FrontBody({ hipY = 64, hl }: { hipY?: number; hl?: "chest" | "abs" | "traps" }) {
  return (
    <g>
      <Head c={[80, 24]} />
      <Seg a={[80, 32]} b={[80, hipY]} c={hl === "abs" ? ORANGE : FIG} w={hl === "abs" ? 6.5 : 5} />
      <Seg a={[62, 38]} b={[98, 38]} c={hl === "chest" || hl === "traps" ? ORANGE : FIG} w={hl ? 6.5 : 5} />
      <Seg a={[70, hipY]} b={[68, 86]} />
      <Seg a={[68, 86]} b={[68, 104]} />
      <Seg a={[90, hipY]} b={[92, 86]} />
      <Seg a={[92, 86]} b={[92, 104]} />
    </g>
  );
}
// Side-view standing figure facing right; arms drawn per scene.
function SideBody({ x = 80, hl }: { x?: number; hl?: "back" | "abs" }) {
  return (
    <g>
      <Head c={[x + 2, 24]} />
      <Seg a={[x, 34]} b={[x, 62]} c={hl ? ORANGE : FIG} w={hl ? 6.5 : 5} />
      <Seg a={[x, 62]} b={[x, 84]} />
      <Seg a={[x, 84]} b={[x, 104]} />
      <Seg a={[x, 104]} b={[x + 9, 106]} w={4} />
    </g>
  );
}

/* ---------------- Chest ---------------- */

function BenchPress({ variant }: { variant?: string }) {
  const incline = variant === "incline";
  const close = variant === "close";
  const upper = (
    <>
      <Head c={[44, 70]} />
      <Seg a={[54, 73]} b={[88, 77]} />
      <Seg a={[56, 72]} b={[72, 74]} c={close ? FIG : ORANGE} w={close ? 5 : 7} />
      <Rot o={[56, 72]} a1={close ? 30 : 38}>
        <Seg a={[56, 72]} b={[56, 54]} c={close ? ORANGE : FIG} w={close ? 6.5 : 5} />
        <Rot o={[56, 54]} a1={close ? -30 : -38}>
          <Seg a={[56, 54]} b={[56, 37]} />
          {incline ? <DB c={[56, 34]} /> : <Plate c={[56, 34]} />}
          <Dot c={[56, 54]} />
        </Rot>
        <Dot c={[56, 72]} />
      </Rot>
    </>
  );
  return (
    <g>
      <Floor />
      {incline ? (
        <g stroke={STEEL} strokeWidth={4} strokeLinecap="round">
          <line x1={36} y1={62} x2={100} y2={80} strokeWidth={6} />
          <line x1={48} y1={66} x2={48} y2={106} />
          <line x1={94} y1={78} x2={94} y2={106} />
        </g>
      ) : (
        <Bench x={34} y={80} w={74} />
      )}
      <Seg a={[88, 77]} b={[102, 88]} />
      <Seg a={[102, 88]} b={[100, 104]} />
      {incline ? <g transform="rotate(22 88 77)">{upper}</g> : upper}
    </g>
  );
}

function SeatedPress() {
  return (
    <g>
      <Floor />
      <g stroke={STEEL} strokeWidth={4} strokeLinecap="round">
        <line x1={54} y1={30} x2={54} y2={106} />
        <line x1={54} y1={70} x2={88} y2={70} strokeWidth={6} />
        <line x1={84} y1={70} x2={84} y2={106} />
      </g>
      <Head c={[68, 32]} />
      <Seg a={[66, 40]} b={[66, 68]} />
      <Seg a={[66, 42]} b={[66, 56]} c={ORANGE} w={7} />
      <Seg a={[66, 68]} b={[90, 70]} />
      <Seg a={[90, 70]} b={[90, 104]} />
      <Rot o={[66, 44]} a1={-26}>
        <Seg a={[66, 44]} b={[76, 58]} />
        <Rot o={[76, 58]} a1={40}>
          <Seg a={[76, 58]} b={[88, 48]} />
          <Seg a={[88, 40]} b={[88, 56]} c={STEEL} w={4} />
          <Dot c={[76, 58]} />
        </Rot>
      </Rot>
      <Dot c={[66, 44]} />
    </g>
  );
}

function Fly() {
  const arm = (side: 1 | -1) => {
    const sh: P = [80 + side * 18, 38];
    const el: P = [80 + side * 33, 50];
    const ha: P = [80 + side * 45, 54];
    return (
      <g key={side}>
        <Tower x={80 + side * 62} pulleyY={30} />
        <Cab o={[80 + side * 62, 30]} a1={side * 22} s1={1.9}>
          <Cable a={[80 + side * 62, 30]} b={ha} />
        </Cab>
        <Mov x1={side * -30} y1={6}>
          <Seg a={sh} b={el} />
          <Seg a={el} b={ha} />
          <Dot c={el} />
          <Dot c={ha} col={STEEL} />
        </Mov>
        <Dot c={sh} />
      </g>
    );
  };
  return (
    <g>
      <Floor />
      <FrontBody hl="chest" />
      {arm(-1)}
      {arm(1)}
    </g>
  );
}

function PushUp() {
  return (
    <g>
      <Floor />
      <Rot o={[52, 104]} a1={5.5}>
        <Head c={[40, 56]} />
        <Seg a={[50, 60]} b={[98, 72]} />
        <Seg a={[52, 61]} b={[70, 65]} c={ORANGE} w={7} />
        <Seg a={[98, 72]} b={[130, 102]} />
        <Seg a={[50, 60]} b={[52, 104]} />
        <Dot c={[50, 60]} />
      </Rot>
      <Dot c={[52, 104]} col={STEEL} />
    </g>
  );
}

function Dip() {
  return (
    <g>
      <Floor />
      <g stroke={STEEL} strokeWidth={4} strokeLinecap="round">
        <line x1={46} y1={58} x2={114} y2={58} strokeWidth={5} />
        <line x1={54} y1={58} x2={54} y2={106} />
        <line x1={106} y1={58} x2={106} y2={106} />
      </g>
      <Rot o={[80, 58]} a1={-16}>
        <Seg a={[70, 46]} b={[80, 58]} />
        <Dot c={[70, 46]} />
      </Rot>
      <Mov y1={11}>
        <Head c={[82, 18]} />
        <Seg a={[80, 28]} b={[80, 56]} />
        <Seg a={[80, 30]} b={[80, 44]} c={ORANGE} w={7} />
        <Seg a={[80, 32]} b={[70, 46]} />
        <Seg a={[80, 56]} b={[86, 76]} />
        <Seg a={[86, 76]} b={[80, 94]} />
        <Dot c={[80, 32]} />
        <Dot c={[70, 46]} />
      </Mov>
      <Dot c={[80, 58]} col={STEEL} />
    </g>
  );
}

/* ---------------- Back ---------------- */

function Pulldown() {
  return (
    <g>
      <Floor />
      <Tower x={122} pulleyY={16} />
      <g stroke={STEEL} strokeWidth={4} strokeLinecap="round">
        <line x1={52} y1={72} x2={88} y2={72} strokeWidth={6} />
        <line x1={58} y1={72} x2={58} y2={106} />
        <line x1={92} y1={72} x2={100} y2={92} />
      </g>
      <Head c={[72, 34]} />
      <Seg a={[70, 42]} b={[68, 70]} c={ORANGE} w={6.5} />
      <Seg a={[68, 70]} b={[92, 72]} />
      <Seg a={[92, 72]} b={[98, 90]} />
      <Cab o={[122, 16]} a1={-54} s1={1.14}>
        <Cable a={[122, 16]} b={[94, 18]} />
      </Cab>
      <Rot o={[70, 44]} a1={46}>
        <Seg a={[70, 44]} b={[86, 30]} />
        <Seg a={[86, 30]} b={[94, 18]} />
        <Seg a={[82, 18]} b={[106, 18]} c={STEEL} w={4} />
        <Dot c={[86, 30]} />
        <Dot c={[70, 44]} />
      </Rot>
    </g>
  );
}

function BentRow() {
  return (
    <g>
      <Floor />
      <Seg a={[64, 62]} b={[62, 84]} />
      <Seg a={[62, 84]} b={[62, 104]} />
      <Seg a={[64, 62]} b={[72, 84]} />
      <Seg a={[72, 84]} b={[74, 104]} />
      <Seg a={[64, 62]} b={[94, 42]} c={ORANGE} w={6.5} />
      <Head c={[103, 37]} />
      <Rot o={[94, 44]} a1={38}>
        <Seg a={[94, 44]} b={[94, 64]} />
        <Rot o={[94, 64]} a1={-30}>
          <Seg a={[94, 64]} b={[94, 82]} />
          <Plate c={[94, 84]} r={10} />
          <Dot c={[94, 64]} />
        </Rot>
      </Rot>
      <Dot c={[94, 44]} />
    </g>
  );
}

function SeatedRow() {
  return (
    <g>
      <Floor />
      <Tower x={134} pulleyY={66} />
      <g stroke={STEEL} strokeWidth={4} strokeLinecap="round">
        <line x1={44} y1={72} x2={84} y2={72} strokeWidth={6} />
        <line x1={50} y1={72} x2={50} y2={106} />
        <line x1={116} y1={58} x2={122} y2={92} />
      </g>
      <Head c={[64, 30]} />
      <Seg a={[62, 38]} b={[60, 70]} c={ORANGE} w={6.5} />
      <Seg a={[60, 70]} b={[88, 70]} />
      <Seg a={[88, 70]} b={[114, 80]} />
      <Cab o={[134, 66]} a1={-25} s1={1.72}>
        <Cable a={[134, 66]} b={[106, 56]} />
      </Cab>
      <Rot o={[62, 42]} a1={70}>
        <Seg a={[62, 42]} b={[86, 50]} />
        <Rot o={[86, 50]} a1={-80}>
          <Seg a={[86, 50]} b={[106, 56]} />
          <Dot c={[86, 50]} />
          <Dot c={[106, 56]} col={STEEL} />
        </Rot>
      </Rot>
      <Dot c={[62, 42]} />
    </g>
  );
}

function PullUp({ variant }: { variant?: string }) {
  const chin = variant === "chin";
  return (
    <g>
      <Floor />
      <g stroke={STEEL} strokeWidth={4} strokeLinecap="round">
        <line x1={44} y1={14} x2={116} y2={14} strokeWidth={5} />
        <line x1={48} y1={14} x2={48} y2={106} />
        <line x1={112} y1={14} x2={112} y2={106} />
      </g>
      <Mov y1={-17}>
        <Head c={[80, 36]} />
        <Seg a={[80, 44]} b={[80, 70]} c={chin ? FIG : ORANGE} w={chin ? 5 : 6.5} />
        <Seg a={[62, 46]} b={[98, 46]} />
        <Seg a={[62, 46]} b={[58, 28]} c={chin ? ORANGE : FIG} w={chin ? 6.5 : 5} />
        <Seg a={[58, 28]} b={[60, 14]} />
        <Seg a={[98, 46]} b={[102, 28]} c={chin ? ORANGE : FIG} w={chin ? 6.5 : 5} />
        <Seg a={[102, 28]} b={[100, 14]} />
        <Seg a={[74, 70]} b={[72, 90]} />
        <Seg a={[72, 90]} b={[76, 104]} />
        <Seg a={[86, 70]} b={[88, 90]} />
        <Seg a={[88, 90]} b={[84, 104]} />
      </Mov>
    </g>
  );
}

function OneArmRow() {
  return (
    <g>
      <Floor />
      <Bench x={34} y={78} w={76} />
      <Seg a={[58, 60]} b={[66, 78]} />
      <Seg a={[66, 78]} b={[52, 104]} />
      <Seg a={[58, 60]} b={[92, 44]} c={ORANGE} w={6.5} />
      <Head c={[101, 39]} />
      <Seg a={[88, 46]} b={[84, 78]} />
      <Rot o={[92, 46]} a1={36}>
        <Seg a={[92, 46]} b={[94, 66]} />
        <Rot o={[94, 66]} a1={-28}>
          <Seg a={[94, 66]} b={[94, 84]} />
          <DB c={[94, 88]} />
          <Dot c={[94, 66]} />
        </Rot>
      </Rot>
      <Dot c={[92, 46]} />
    </g>
  );
}

function ChestRow() {
  return (
    <g>
      <Floor />
      <g stroke={STEEL} strokeWidth={4} strokeLinecap="round">
        <line x1={44} y1={84} x2={102} y2={54} strokeWidth={6} />
        <line x1={56} y1={78} x2={56} y2={106} />
        <line x1={96} y1={58} x2={96} y2={106} />
      </g>
      <Seg a={[58, 72]} b={[52, 104]} />
      <Seg a={[58, 72]} b={[66, 104]} />
      <Seg a={[58, 72]} b={[94, 52]} c={ORANGE} w={6.5} />
      <Head c={[103, 47]} />
      <Rot o={[92, 54]} a1={36}>
        <Seg a={[92, 54]} b={[94, 74]} />
        <Rot o={[94, 74]} a1={-28}>
          <Seg a={[94, 74]} b={[94, 90]} />
          <Seg a={[86, 92]} b={[102, 92]} c={STEEL} w={4} />
          <Dot c={[94, 74]} />
        </Rot>
      </Rot>
      <Dot c={[92, 54]} />
    </g>
  );
}

/* ---------------- Shoulders ---------------- */

function OverheadPress({ variant }: { variant?: string }) {
  const db = variant === "dumbbell";
  return (
    <g>
      <Floor />
      {db && (
        <g stroke={STEEL} strokeWidth={4} strokeLinecap="round">
          <line x1={52} y1={36} x2={52} y2={106} />
          <line x1={52} y1={72} x2={88} y2={72} strokeWidth={6} />
          <line x1={84} y1={72} x2={84} y2={106} />
        </g>
      )}
      {db ? (
        <>
          <Head c={[68, 32]} />
          <Seg a={[66, 40]} b={[66, 70]} />
          <Seg a={[66, 70]} b={[90, 72]} />
          <Seg a={[90, 72]} b={[90, 104]} />
        </>
      ) : (
        <SideBody x={70} />
      )}
      {db ? (
        <Rot o={[66, 44]} a1={-50}>
          <Seg a={[66, 44]} b={[84, 52]} c={ORANGE} w={6.5} />
          <Rot o={[84, 52]} a1={50}>
            <Seg a={[84, 52]} b={[86, 36]} />
            <DB c={[86, 32]} />
            <Dot c={[84, 52]} />
          </Rot>
        </Rot>
      ) : (
        <Rot o={[70, 40]} a1={-52}>
          <Seg a={[70, 40]} b={[86, 52]} c={ORANGE} w={6.5} />
          <Rot o={[86, 52]} a1={52}>
            <Seg a={[86, 52]} b={[86, 36]} />
            <Plate c={[86, 33]} r={9} />
            <Dot c={[86, 52]} />
          </Rot>
        </Rot>
      )}
      <Dot c={db ? [66, 44] : [70, 40]} col={ORANGE} />
    </g>
  );
}

function LateralRaise({ variant }: { variant?: string }) {
  const cable = variant === "cable";
  const arm = (side: 1 | -1, animated: boolean) => {
    const sh: P = [80 + side * 18, 38];
    const el: P = [80 + side * 25, 58];
    const ha: P = [80 + side * 27, 78];
    const inner = (
      <>
        <Seg a={sh} b={el} />
        <Seg a={el} b={ha} />
        {cable && side === 1 ? <Dot c={ha} col={STEEL} /> : <DB c={[ha[0], ha[1] + 4]} />}
        <Dot c={el} />
      </>
    );
    return (
      <g key={side}>
        {animated ? (
          <Rot o={sh} a1={side * -54}>
            {inner}
          </Rot>
        ) : (
          inner
        )}
        <Dot c={sh} col={ORANGE} />
      </g>
    );
  };
  return (
    <g>
      <Floor />
      {cable && <Tower x={148} pulleyY={96} />}
      <FrontBody />
      {cable && (
        <Cab o={[148, 96]} a1={64} s1={1.3}>
          <Cable a={[148, 96]} b={[107, 78]} />
        </Cab>
      )}
      {arm(-1, !cable)}
      {arm(1, true)}
    </g>
  );
}

function RearFly() {
  const arm = (side: 1 | -1) => {
    const sh: P = [80 + side * 18, 40];
    const el: P = [80 + side * 24, 58];
    const ha: P = [80 + side * 12, 72];
    return (
      <g key={side}>
        <Rot o={sh} a1={side * -68}>
          <Seg a={sh} b={el} />
          <Seg a={el} b={ha} />
          <Seg a={[ha[0], ha[1] - 7]} b={[ha[0], ha[1] + 7]} c={STEEL} w={4} />
          <Dot c={el} />
        </Rot>
        <Dot c={sh} col={ORANGE} />
      </g>
    );
  };
  return (
    <g>
      <Floor />
      <g stroke={STEEL} strokeWidth={4} strokeLinecap="round">
        <rect x={68} y={40} width={24} height={30} rx={4} fill="none" />
        <line x1={60} y1={78} x2={100} y2={78} strokeWidth={6} />
        <line x1={66} y1={78} x2={66} y2={106} />
        <line x1={94} y1={78} x2={94} y2={106} />
      </g>
      <Head c={[80, 26]} />
      <Seg a={[62, 40]} b={[98, 40]} />
      <Seg a={[72, 78]} b={[66, 96]} />
      <Seg a={[88, 78]} b={[94, 96]} />
      {arm(-1)}
      {arm(1)}
    </g>
  );
}

function FacePull() {
  return (
    <g>
      <Floor />
      <Tower x={136} pulleyY={32} />
      <SideBody x={70} />
      <Cab o={[136, 32]} a1={-3} s1={1.66}>
        <Cable a={[136, 32]} b={[108, 36]} />
      </Cab>
      <Rot o={[70, 40]} a1={40}>
        <Seg a={[70, 40]} b={[92, 46]} c={ORANGE} w={6.5} />
        <Rot o={[92, 46]} a1={-75}>
          <Seg a={[92, 46]} b={[108, 36]} />
          <Dot c={[92, 46]} />
          <Dot c={[108, 36]} col={STEEL} />
        </Rot>
      </Rot>
      <Dot c={[70, 40]} col={ORANGE} />
    </g>
  );
}

/* ---------------- Arms ---------------- */

function Curl({ variant }: { variant?: string }) {
  if (variant === "incline") {
    return (
      <g>
        <Floor />
        <g stroke={STEEL} strokeWidth={4} strokeLinecap="round">
          <line x1={38} y1={60} x2={94} y2={78} strokeWidth={6} />
          <line x1={50} y1={64} x2={50} y2={106} />
          <line x1={88} y1={76} x2={88} y2={106} />
        </g>
        <Seg a={[84, 66]} b={[102, 78]} />
        <Seg a={[102, 78]} b={[100, 104]} />
        <g transform="rotate(22 84 66)">
          <Head c={[52, 58]} />
          <Seg a={[62, 62]} b={[84, 66]} />
          <Seg a={[64, 62]} b={[58, 82]} c={ORANGE} w={6.5} />
          <Rot o={[58, 82]} a1={-122}>
            <Seg a={[58, 82]} b={[56, 100]} />
            <DB c={[56, 104]} />
            <Dot c={[58, 82]} />
          </Rot>
          <Dot c={[64, 62]} />
        </g>
      </g>
    );
  }
  const hammer = variant === "hammer";
  const cable = variant === "cable";
  const arm = (side: 1 | -1) => {
    const sh: P = [80 + side * 18, 38];
    const el: P = [80 + side * 26, 58];
    const ha: P = [80 + side * 24, 80];
    return (
      <g key={side}>
        <Seg a={sh} b={el} c={ORANGE} w={6.5} />
        <Rot o={el} a1={side * 112}>
          <Seg a={el} b={ha} />
          {hammer && <DB c={[ha[0], ha[1] + 3]} />}
          <Dot c={el} />
        </Rot>
        <Dot c={sh} />
      </g>
    );
  };
  return (
    <g>
      <Floor />
      {cable && <Tower x={138} pulleyY={98} />}
      <FrontBody />
      {cable && (
        <Cab o={[138, 98]} a1={25} s1={1.26}>
          <Cable a={[138, 98]} b={[80, 82]} />
        </Cab>
      )}
      {arm(-1)}
      {arm(1)}
      {!hammer && (
        <Mov y1={-33}>
          <Seg a={[46, 82]} b={[114, 82]} c={STEEL} w={4} />
          <Seg a={[46, 74]} b={[46, 90]} c={STEEL} w={5} />
          <Seg a={[114, 74]} b={[114, 90]} c={STEEL} w={5} />
        </Mov>
      )}
    </g>
  );
}

function PreacherCurl() {
  return (
    <g>
      <Floor />
      <g stroke={STEEL} strokeWidth={4} strokeLinecap="round">
        <line x1={62} y1={66} x2={96} y2={44} strokeWidth={7} />
        <line x1={70} y1={62} x2={70} y2={106} />
        <line x1={44} y1={76} x2={76} y2={76} strokeWidth={6} />
        <line x1={50} y1={76} x2={50} y2={106} />
      </g>
      <Head c={[56, 30]} />
      <Seg a={[56, 38]} b={[58, 74]} />
      <Seg a={[58, 74]} b={[82, 78]} />
      <Seg a={[82, 78]} b={[82, 104]} />
      <Seg a={[58, 42]} b={[84, 56]} c={ORANGE} w={6.5} />
      <Rot o={[84, 56]} a1={-108}>
        <Seg a={[84, 56]} b={[102, 68]} />
        <Seg a={[102, 60]} b={[102, 76]} c={STEEL} w={4} />
        <Dot c={[84, 56]} />
      </Rot>
      <Dot c={[58, 42]} />
    </g>
  );
}

function Pushdown({ variant }: { variant?: string }) {
  const single = variant === "single";
  return (
    <g>
      <Floor />
      <Tower x={124} pulleyY={16} />
      <SideBody x={72} />
      <Cab o={[124, 16]} a1={2} s1={1.45}>
        <Cable a={[124, 16]} b={[102, 54]} />
      </Cab>
      <Seg a={[72, 40]} b={[80, 58]} c={ORANGE} w={6.5} />
      <Rot o={[80, 58]} a1={74}>
        <Seg a={[80, 58]} b={[102, 54]} />
        {single ? (
          <Dot c={[102, 54]} col={STEEL} />
        ) : (
          <Seg a={[102, 46]} b={[102, 62]} c={STEEL} w={4} />
        )}
        <Dot c={[80, 58]} />
      </Rot>
      <Dot c={[72, 40]} />
    </g>
  );
}

function OverheadExt() {
  return (
    <g>
      <Floor />
      <Tower x={26} pulleyY={16} />
      <SideBody x={84} />
      <Cab o={[26, 16]} a1={-6} s1={1.3}>
        <Cable a={[26, 16]} b={[66, 30]} />
      </Cab>
      <Seg a={[84, 40]} b={[80, 22]} c={ORANGE} w={6.5} />
      <Rot o={[80, 22]} a1={112}>
        <Seg a={[80, 22]} b={[66, 30]} />
        <Dot c={[66, 30]} col={STEEL} />
        <Dot c={[80, 22]} />
      </Rot>
      <Dot c={[84, 40]} />
    </g>
  );
}

function SkullCrusher() {
  return (
    <g>
      <Floor />
      <Bench x={34} y={80} w={74} />
      <Head c={[44, 70]} />
      <Seg a={[54, 73]} b={[88, 77]} />
      <Seg a={[88, 77]} b={[102, 88]} />
      <Seg a={[102, 88]} b={[100, 104]} />
      <Seg a={[56, 72]} b={[56, 52]} c={ORANGE} w={6.5} />
      <Rot o={[56, 52]} a1={-96}>
        <Seg a={[56, 52]} b={[56, 34]} />
        <Plate c={[56, 32]} r={9} />
        <Dot c={[56, 52]} />
      </Rot>
      <Dot c={[56, 72]} />
    </g>
  );
}

function BenchDip() {
  return (
    <g>
      <Floor />
      <Bench x={22} y={72} w={52} />
      <Rot o={[64, 72]} a1={14}>
        <Seg a={[56, 58]} b={[64, 72]} />
        <Dot c={[56, 58]} />
      </Rot>
      <Mov y1={11}>
        <Head c={[78, 30]} />
        <Seg a={[76, 38]} b={[80, 66]} />
        <Seg a={[76, 40]} b={[56, 58]} c={ORANGE} w={6.5} />
        <Seg a={[80, 66]} b={[102, 74]} />
        <Seg a={[102, 74]} b={[110, 98]} />
        <Dot c={[76, 40]} />
        <Dot c={[56, 58]} />
      </Mov>
      <Dot c={[64, 72]} col={STEEL} />
    </g>
  );
}

/* ---------------- Legs ---------------- */

function Squat() {
  return (
    <g>
      <Floor />
      <Rot o={[80, 104]} a1={13}>
        <Seg a={[80, 84]} b={[80, 104]} />
        <Seg a={[80, 104]} b={[90, 106]} w={4} />
        <Rot o={[80, 84]} a1={-52}>
          <Seg a={[80, 84]} b={[80, 62]} c={ORANGE} w={6.5} />
          <Rot o={[80, 62]} a1={34}>
            <Seg a={[80, 62]} b={[80, 36]} />
            <Head c={[84, 26]} />
            <Plate c={[70, 37]} r={11} />
            <Seg a={[80, 40]} b={[70, 34]} />
            <Dot c={[80, 62]} />
          </Rot>
          <Dot c={[80, 84]} />
        </Rot>
      </Rot>
    </g>
  );
}

function LegPress() {
  return (
    <g>
      <Floor />
      <g stroke={STEEL} strokeWidth={4} strokeLinecap="round">
        <line x1={30} y1={44} x2={52} y2={82} strokeWidth={6} />
        <line x1={36} y1={106} x2={120} y2={106} />
        <line x1={104} y1={106} x2={122} y2={44} strokeDasharray="3 4" />
      </g>
      <Head c={[42, 44]} />
      <Seg a={[46, 52]} b={[56, 76]} />
      <Rot o={[56, 76]} a1={-16}>
        <Seg a={[56, 76]} b={[84, 64]} c={ORANGE} w={6.5} />
        <Rot o={[84, 64]} a1={34}>
          <Seg a={[84, 64]} b={[106, 54]} />
          <Seg a={[100, 36]} b={[116, 70]} c={STEEL} w={6} />
          <Dot c={[84, 64]} />
        </Rot>
        <Dot c={[56, 76]} />
      </Rot>
    </g>
  );
}

function HackSquat() {
  return (
    <g>
      <Floor />
      <g stroke={STEEL} strokeWidth={4} strokeLinecap="round">
        <line x1={52} y1={16} x2={84} y2={92} strokeDasharray="3 4" />
        <line x1={84} y1={98} x2={124} y2={98} strokeWidth={6} />
        <line x1={112} y1={98} x2={112} y2={106} />
      </g>
      <Seg a={[92, 98]} b={[102, 98]} w={4} />
      <Rot o={[96, 98]} a1={14}>
        <Seg a={[90, 78]} b={[96, 98]} />
        <Rot o={[90, 78]} a1={-48}>
          <Seg a={[90, 78]} b={[82, 58]} c={ORANGE} w={6.5} />
          <Seg a={[82, 58]} b={[68, 30]} />
          <Head c={[64, 22]} />
          <Seg a={[64, 34]} b={[88, 44]} c={STEEL} w={6} />
          <Dot c={[90, 78]} />
          <Dot c={[82, 58]} />
        </Rot>
      </Rot>
    </g>
  );
}

function LegExtension() {
  return (
    <g>
      <Floor />
      <g stroke={STEEL} strokeWidth={4} strokeLinecap="round">
        <line x1={44} y1={34} x2={44} y2={106} />
        <line x1={44} y1={68} x2={84} y2={68} strokeWidth={6} />
        <line x1={80} y1={68} x2={80} y2={106} />
      </g>
      <Head c={[56, 30]} />
      <Seg a={[54, 38]} b={[54, 66]} />
      <Seg a={[54, 66]} b={[88, 68]} c={ORANGE} w={6.5} />
      <Rot o={[88, 68]} a1={-82}>
        <Seg a={[88, 68]} b={[88, 94]} />
        <Seg a={[80, 90]} b={[96, 90]} c={STEEL} w={6} />
        <Dot c={[88, 68]} />
      </Rot>
    </g>
  );
}

function Lunge() {
  return (
    <g>
      <Floor />
      <Seg a={[92, 82]} b={[92, 104]} />
      <Seg a={[58, 86]} b={[42, 102]} />
      <Mov y1={11}>
        <Head c={[76, 22]} />
        <Seg a={[76, 30]} b={[76, 60]} />
        <Seg a={[76, 60]} b={[92, 82]} c={ORANGE} w={6.5} />
        <Seg a={[76, 60]} b={[58, 86]} />
        <Seg a={[76, 36]} b={[72, 58]} />
        <Seg a={[72, 58]} b={[72, 76]} />
        <DB c={[72, 80]} />
        <Dot c={[92, 82]} />
        <Dot c={[58, 86]} />
      </Mov>
    </g>
  );
}

function SplitSquat() {
  return (
    <g>
      <Floor />
      <Bench x={104} y={68} w={40} />
      <Seg a={[62, 82]} b={[62, 104]} />
      <Mov y1={11}>
        <Head c={[74, 20]} />
        <Seg a={[74, 28]} b={[74, 58]} />
        <Seg a={[74, 58]} b={[62, 82]} c={ORANGE} w={6.5} />
        <Seg a={[74, 58]} b={[96, 74]} />
        <Seg a={[96, 74]} b={[112, 66]} />
        <Seg a={[74, 34]} b={[70, 56]} />
        <Seg a={[70, 56]} b={[70, 74]} />
        <DB c={[70, 78]} />
        <Dot c={[62, 82]} />
      </Mov>
    </g>
  );
}

/* ---------------- Hamstrings & glutes ---------------- */

function Hinge({ deadlift = false }: { deadlift?: boolean }) {
  const hip: P = deadlift ? [70, 68] : [74, 62];
  return (
    <g>
      <Floor />
      <Seg a={hip} b={[72, 86]} />
      <Seg a={[72, 86]} b={[72, 104]} />
      <Seg a={hip} b={[82, 86]} c={ORANGE} w={6.5} />
      <Seg a={[82, 86]} b={[84, 104]} />
      <Rot o={hip} a0={deadlift ? 56 : 0} a1={deadlift ? 0 : 50}>
        <Seg a={hip} b={[hip[0] + 4, hip[1] - 26]} />
        <Head c={[hip[0] + 7, hip[1] - 36]} />
        <Seg a={[hip[0] + 4, hip[1] - 22]} b={[hip[0] + 10, hip[1] + 8]} />
        <Plate c={[hip[0] + 11, hip[1] + 12]} r={deadlift ? 14 : 11} />
        <Dot c={hip} />
      </Rot>
    </g>
  );
}

function HipThrust() {
  return (
    <g>
      <Floor />
      <Bench x={20} y={62} w={44} />
      <Seg a={[104, 74]} b={[104, 100]} />
      <Rot o={[52, 60]} a1={-15}>
        <Head c={[44, 48]} />
        <Seg a={[52, 56]} b={[84, 78]} />
        <Seg a={[84, 78]} b={[104, 74]} c={ORANGE} w={6.5} />
        <Plate c={[84, 70]} r={10} />
        <Dot c={[84, 78]} col={ORANGE} />
        <Dot c={[104, 74]} />
      </Rot>
    </g>
  );
}

function LyingCurl() {
  return (
    <g>
      <Floor />
      <Bench x={30} y={74} w={92} />
      <Head c={[40, 64]} />
      <Seg a={[50, 68]} b={[88, 70]} />
      <Seg a={[88, 70]} b={[106, 72]} c={ORANGE} w={6.5} />
      <Rot o={[106, 72]} a1={-96}>
        <Seg a={[106, 72]} b={[124, 74]} />
        <Seg a={[124, 66]} b={[124, 82]} c={STEEL} w={6} />
        <Dot c={[106, 72]} />
      </Rot>
    </g>
  );
}

function SeatedCurl() {
  return (
    <g>
      <Floor />
      <g stroke={STEEL} strokeWidth={4} strokeLinecap="round">
        <line x1={42} y1={32} x2={42} y2={106} />
        <line x1={42} y1={68} x2={84} y2={68} strokeWidth={6} />
        <line x1={78} y1={68} x2={78} y2={106} />
        <line x1={84} y1={60} x2={102} y2={60} strokeWidth={6} />
      </g>
      <Head c={[54, 28]} />
      <Seg a={[52, 36]} b={[52, 66]} />
      <Seg a={[52, 66]} b={[88, 68]} c={ORANGE} w={6.5} />
      <Rot o={[88, 68]} a1={78}>
        <Seg a={[88, 68]} b={[112, 80]} />
        <Seg a={[106, 72]} b={[118, 88]} c={STEEL} w={6} />
        <Dot c={[88, 68]} />
      </Rot>
    </g>
  );
}

function Kickback() {
  return (
    <g>
      <Floor />
      <Tower x={128} pulleyY={92} />
      <Seg a={[70, 60]} b={[66, 84]} />
      <Seg a={[66, 84]} b={[66, 104]} />
      <Seg a={[70, 60]} b={[96, 42]} />
      <Head c={[105, 37]} />
      <Seg a={[94, 44]} b={[120, 70]} />
      <Cab o={[128, 92]} a1={14} s1={1.25}>
        <Cable a={[128, 92]} b={[78, 100]} />
      </Cab>
      <Rot o={[70, 60]} a1={40}>
        <Seg a={[70, 60]} b={[76, 82]} c={ORANGE} w={6.5} />
        <Seg a={[76, 82]} b={[78, 100]} />
        <Dot c={[70, 60]} col={ORANGE} />
        <Dot c={[76, 82]} />
      </Rot>
    </g>
  );
}

/* ---------------- Calves ---------------- */

function CalfRaise({ variant }: { variant?: string }) {
  if (variant === "seated") {
    return (
      <g>
        <Floor />
        <g stroke={STEEL} strokeWidth={4} strokeLinecap="round">
          <line x1={44} y1={70} x2={80} y2={70} strokeWidth={6} />
          <line x1={50} y1={70} x2={50} y2={106} />
          <line x1={76} y1={62} x2={98} y2={62} strokeWidth={6} />
        </g>
        <Head c={[58, 30]} />
        <Seg a={[56, 38]} b={[56, 68]} />
        <Seg a={[56, 68]} b={[88, 68]} />
        <Seg a={[88, 68]} b={[88, 96]} c={ORANGE} w={6.5} />
        <Rot o={[98, 104]} a1={-24}>
          <Seg a={[88, 96]} b={[98, 104]} />
          <Dot c={[88, 96]} />
        </Rot>
        <Seg a={[88, 104]} b={[104, 106]} c={STEEL} w={4} />
      </g>
    );
  }
  const single = variant === "single";
  const donkey = variant === "donkey";
  return (
    <g>
      <Floor />
      <Seg a={[62, 106]} b={[104, 106]} c={STEEL} w={5} />
      <Mov y1={-7}>
        {donkey ? (
          <>
            <Seg a={[76, 62]} b={[104, 46]} />
            <Head c={[113, 42]} />
            <Seg a={[102, 48]} b={[116, 72]} />
          </>
        ) : (
          <>
            <Head c={[80, 22]} />
            <Seg a={[80, 30]} b={[80, 60]} />
            {!single && (
              <g stroke={STEEL} strokeWidth={5} strokeLinecap="round">
                <line x1={64} y1={34} x2={96} y2={34} />
              </g>
            )}
            {single && (
              <>
                <Seg a={[80, 36]} b={[74, 58]} />
                <Seg a={[74, 58]} b={[74, 76]} />
                <DB c={[74, 80]} />
                <Seg a={[80, 60]} b={[94, 76]} />
                <Seg a={[94, 76]} b={[90, 92]} />
              </>
            )}
          </>
        )}
        <Seg a={[80, 60]} b={[80, 82]} c={ORANGE} w={6.5} />
        <Seg a={[80, 82]} b={[80, 100]} c={ORANGE} w={6.5} />
        <Seg a={[80, 100]} b={[92, 104]} w={4} />
      </Mov>
    </g>
  );
}

function CalfPress() {
  return (
    <g>
      <Floor />
      <g stroke={STEEL} strokeWidth={4} strokeLinecap="round">
        <line x1={28} y1={46} x2={50} y2={84} strokeWidth={6} />
        <line x1={36} y1={106} x2={118} y2={106} />
        <line x1={108} y1={34} x2={122} y2={74} strokeWidth={6} />
      </g>
      <Head c={[40, 46]} />
      <Seg a={[44, 54]} b={[54, 78]} />
      <Seg a={[54, 78]} b={[84, 66]} />
      <Seg a={[84, 66]} b={[104, 58]} c={ORANGE} w={6.5} />
      <Rot o={[112, 52]} a1={22}>
        <Seg a={[104, 58]} b={[112, 52]} />
        <Dot c={[104, 58]} />
      </Rot>
    </g>
  );
}

/* ---------------- Abs & core ---------------- */

function CableCrunch() {
  return (
    <g>
      <Floor />
      <Tower x={128} pulleyY={18} />
      <Seg a={[66, 88]} b={[66, 104]} />
      <Seg a={[66, 104]} b={[48, 104]} w={4} />
      <Cab o={[128, 18]} a1={-51} s1={0.91}>
        <Cable a={[128, 18]} b={[84, 34]} />
      </Cab>
      <Rot o={[66, 88]} a1={40}>
        <Seg a={[66, 88]} b={[70, 54]} c={ORANGE} w={6.5} />
        <Head c={[74, 44]} />
        <Seg a={[70, 56]} b={[84, 40]} />
        <Dot c={[84, 34]} col={STEEL} />
        <Dot c={[66, 88]} />
      </Rot>
    </g>
  );
}

function Hanging({ variant }: { variant?: string }) {
  // leg-raise and dead-hang share the bar scaffold
  const raise = variant === "raise";
  const body = (
    <>
      <Head c={[80, 38]} />
      <Seg a={[80, 46]} b={[80, 72]} c={raise ? ORANGE : FIG} w={raise ? 6.5 : 5} />
      <Seg a={[80, 48]} b={[66, 30]} c={raise ? FIG : ORANGE} w={raise ? 5 : 6.5} />
      <Seg a={[66, 30]} b={[62, 14]} />
      <Seg a={[80, 48]} b={[94, 30]} c={raise ? FIG : ORANGE} w={raise ? 5 : 6.5} />
      <Seg a={[94, 30]} b={[98, 14]} />
      {raise ? (
        <Rot o={[80, 72]} a1={-78}>
          <Seg a={[80, 72]} b={[78, 94]} />
          <Seg a={[78, 94]} b={[78, 110]} />
          <Seg a={[80, 72]} b={[84, 94]} />
          <Seg a={[84, 94]} b={[84, 110]} />
          <Dot c={[80, 72]} />
        </Rot>
      ) : (
        <>
          <Seg a={[80, 72]} b={[76, 92]} />
          <Seg a={[76, 92]} b={[78, 106]} />
          <Seg a={[80, 72]} b={[84, 92]} />
          <Seg a={[84, 92]} b={[82, 106]} />
        </>
      )}
    </>
  );
  return (
    <g>
      <Floor />
      <g stroke={STEEL} strokeWidth={4} strokeLinecap="round">
        <line x1={40} y1={14} x2={120} y2={14} strokeWidth={5} />
        <line x1={44} y1={14} x2={44} y2={106} />
        <line x1={116} y1={14} x2={116} y2={106} />
      </g>
      {raise ? body : <Rot o={[80, 14]} a0={-2.5} a1={2.5} dur={3.2}>{body}</Rot>}
    </g>
  );
}

function Plank() {
  return (
    <g>
      <Floor />
      <Mov y1={2.5} dur={3.4}>
        <Head c={[42, 62]} />
        <Seg a={[52, 66]} b={[100, 76]} c={ORANGE} w={6.5} />
        <Seg a={[100, 76]} b={[130, 100]} />
        <Seg a={[52, 66]} b={[54, 92]} />
        <Seg a={[54, 92]} b={[70, 102]} />
        <Dot c={[52, 66]} />
        <Dot c={[54, 92]} />
      </Mov>
    </g>
  );
}

function SitUp() {
  return (
    <g>
      <Floor />
      <g stroke={STEEL} strokeWidth={4} strokeLinecap="round">
        <line x1={30} y1={88} x2={108} y2={58} strokeWidth={6} />
        <line x1={44} y1={82} x2={44} y2={106} />
        <line x1={100} y1={62} x2={100} y2={106} />
        <line x1={104} y1={52} x2={112} y2={64} />
      </g>
      <Seg a={[84, 66]} b={[104, 58]} />
      <Seg a={[104, 58]} b={[108, 70]} />
      <Rot o={[84, 66]} a0={0} a1={52}>
        <Seg a={[84, 66]} b={[52, 78]} c={ORANGE} w={6.5} />
        <Head c={[42, 80]} />
        <Seg a={[58, 76]} b={[46, 88]} />
        <Dot c={[84, 66]} />
      </Rot>
    </g>
  );
}

function Twist() {
  return (
    <g>
      <Floor />
      <Seg a={[70, 76]} b={[56, 94]} />
      <Seg a={[56, 94]} b={[70, 102]} />
      <Seg a={[90, 76]} b={[104, 94]} />
      <Seg a={[104, 94]} b={[90, 102]} />
      <Rot o={[80, 76]} a0={-13} a1={13} dur={2}>
        <Head c={[80, 28]} />
        <Seg a={[80, 36]} b={[80, 76]} c={ORANGE} w={6.5} />
        <Seg a={[64, 42]} b={[96, 42]} />
        <Seg a={[64, 42]} b={[72, 60]} />
        <Seg a={[96, 42]} b={[88, 60]} />
        <DB c={[80, 62]} vert={false} />
      </Rot>
    </g>
  );
}

function Rollout() {
  return (
    <g>
      <Floor />
      <Seg a={[52, 88]} b={[52, 104]} />
      <Seg a={[52, 104]} b={[36, 104]} w={4} />
      <Rot o={[52, 88]} a1={34}>
        <Seg a={[52, 88]} b={[62, 54]} c={ORANGE} w={6.5} />
        <Head c={[66, 44]} />
        <Seg a={[62, 56]} b={[84, 82]} />
        <Seg a={[84, 82]} b={[92, 98]} />
        <circle cx={94} cy={100} r={7} fill="none" stroke={STEEL} strokeWidth={4} />
        <Dot c={[52, 88]} />
      </Rot>
    </g>
  );
}

/* ---------------- Forearms ---------------- */

function WristCurl({ variant }: { variant?: string }) {
  const reverse = variant === "reverse";
  return (
    <g>
      <Floor />
      <Bench x={24} y={72} w={64} />
      <Seg a={[30, 62]} b={[84, 62]} w={7} />
      <Seg a={[52, 62]} b={[84, 62]} c={ORANGE} w={7} />
      <Rot o={[84, 62]} a0={reverse ? 18 : -18} a1={reverse ? -34 : 34} dur={1.8}>
        <Seg a={[84, 62]} b={[102, 62]} w={6} />
        <Seg a={[102, 48]} b={[102, 76]} c={STEEL} w={4} />
        <Plate c={[102, 62]} r={8} />
        <Dot c={[84, 62]} />
      </Rot>
    </g>
  );
}

function Carry() {
  return (
    <g>
      <Floor />
      <Rot o={[80, 104]} a0={-2.5} a1={2.5} dur={1.6}>
        <FrontBody hl="traps" />
        <Seg a={[62, 38]} b={[56, 58]} />
        <Seg a={[56, 58]} b={[54, 78]} c={ORANGE} w={6.5} />
        <DB c={[54, 84]} />
        <Seg a={[98, 38]} b={[104, 58]} />
        <Seg a={[104, 58]} b={[106, 78]} c={ORANGE} w={6.5} />
        <DB c={[106, 84]} />
      </Rot>
    </g>
  );
}

/* ---------------- Scene switch ---------------- */

function Scene({ demo, variant }: { demo: string; variant?: string }) {
  switch (demo) {
    case "bench-press": return <BenchPress variant={variant} />;
    case "seated-press": return <SeatedPress />;
    case "fly": return <Fly />;
    case "push-up": return <PushUp />;
    case "dip": return <Dip />;
    case "pulldown": return <Pulldown />;
    case "bent-row": return <BentRow />;
    case "seated-row": return <SeatedRow />;
    case "pull-up": return <PullUp variant={variant} />;
    case "one-arm-row": return <OneArmRow />;
    case "chest-row": return <ChestRow />;
    case "overhead-press": return <OverheadPress variant={variant} />;
    case "lateral-raise": return <LateralRaise variant={variant} />;
    case "rear-fly": return <RearFly />;
    case "face-pull": return <FacePull />;
    case "curl": return <Curl variant={variant} />;
    case "preacher-curl": return <PreacherCurl />;
    case "pushdown": return <Pushdown variant={variant} />;
    case "overhead-ext": return <OverheadExt />;
    case "skull-crusher": return <SkullCrusher />;
    case "bench-dip": return <BenchDip />;
    case "squat": return <Squat />;
    case "leg-press": return <LegPress />;
    case "hack-squat": return <HackSquat />;
    case "leg-extension": return <LegExtension />;
    case "lunge": return <Lunge />;
    case "split-squat": return <SplitSquat />;
    case "hinge": return <Hinge />;
    case "deadlift": return <Hinge deadlift />;
    case "hip-thrust": return <HipThrust />;
    case "lying-curl": return <LyingCurl />;
    case "seated-curl": return <SeatedCurl />;
    case "kickback": return <Kickback />;
    case "calf-raise": return <CalfRaise variant={variant} />;
    case "calf-press": return <CalfPress />;
    case "cable-crunch": return <CableCrunch />;
    case "leg-raise": return <Hanging variant="raise" />;
    case "plank": return <Plank />;
    case "sit-up": return <SitUp />;
    case "twist": return <Twist />;
    case "rollout": return <Rollout />;
    case "wrist-curl": return <WristCurl variant={variant} />;
    case "carry": return <Carry />;
    case "dead-hang": return <Hanging />;
    default: return <PushUp />;
  }
}

export default function ExerciseDemo({
  demo,
  variant,
  label,
  index = 0,
}: {
  demo: string;
  variant?: string;
  label: string;
  index?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [run, setRun] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setRun(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => setRun(entries.some((e) => e.isIntersecting)),
      { threshold: 0.08 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`ex-demo${run ? " run" : ""}`}
      role="img"
      aria-label={`${label} — animated demonstration`}
      style={{ "--delay": `${(index % 6) * 0.18}s` } as CSSProperties}
    >
      <svg viewBox="0 0 160 118" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">
        <Scene demo={demo} variant={variant} />
      </svg>
    </div>
  );
}
