import { create } from 'zustand';
import {
  BRICK_WIRE_COLORS,
  MAX_STACK_LAYERS,
  type BrickInstance,
  type BrickKind,
  type CameraPreset,
  type CircuitSimulationResult,
  type CircuitSnapshot,
  type ViewMode,
} from '../types/circuit';
import { BRICK_MAP } from '../engine/catalog';
import { CHALLENGES } from '../engine/challenges';
import { clampGridOrigin, computeAutoStackLayer, wouldCollideAtLayer } from '../engine/geometry';
import { solveCircuit } from '../engine/solver';
import { decodeCircuitFromHash } from '../engine/share';
import { sfx } from '../engine/sfx';

function syncCircuitAudio(
  prevSim: CircuitSimulationResult,
  nextSim: CircuitSimulationResult,
  prevBricks: BrickInstance[],
  nextBricks: BrickInstance[],
  activeChallengeId: string | null,
  isSimulating: boolean,
): void {
  if (!isSimulating) {
    sfx.setMotorHum(false);
    return;
  }

  // 1. Detect newly burned LED or short circuit
  const prevBurned =
    prevSim.hasShortCircuit ||
    Object.values(prevSim.bricks).some((b) => b.status === 'burned');
  const nextBurned =
    nextSim.hasShortCircuit ||
    Object.values(nextSim.bricks).some((b) => b.status === 'burned');
  if (nextBurned && !prevBurned) {
    sfx.playBurnSizzle();
  }

  // 2. Detect mission newly passed -> warm success chime!
  if (activeChallengeId) {
    const ch = CHALLENGES.find((c) => c.id === activeChallengeId);
    if (ch) {
      const wasPassed = ch.evaluate(prevBricks, prevSim).passed;
      const nowPassed = ch.evaluate(nextBricks, nextSim).passed;
      if (nowPassed && !wasPassed) {
        sfx.playSuccessChime();
      }
    }
  }

  // 3. Continuous DC Rover Motor hum when a drive_motor is spinning
  const activeDriveMa = nextBricks
    .filter((b) => b.kind === 'drive_motor')
    .reduce((max, b) => Math.max(max, Math.abs(nextSim.bricks[b.id]?.currentMa ?? 0)), 0);
  if (activeDriveMa > 15) {
    sfx.setMotorHum(true, Math.min(1.3, 0.8 + activeDriveMa / 220));
  } else {
    sfx.setMotorHum(false);
  }
}

const MAX_HISTORY = 40;
let idCounter = 100;
const nextId = (prefix: string) =>
  `${prefix}_${++idCounter}_${Math.random().toString(36).slice(2, 6)}`;

function makeLabel(kind: BrickKind, existing: BrickInstance[]): string {
  const prefixMap: Record<BrickKind, string> = {
    battery_9v: 'B',
    battery_3v: 'B',
    resistor: 'R',
    led: 'D',
    switch: 'S',
    pushbutton: 'SW',
    buzzer: 'BZ',
    motor: 'M',
    drive_motor: 'DM',
    wheel_axle: 'AX',
    polarity_switch: 'H',
    chassis_1x2: 'CH',
    chassis_1x3: 'CH',
    chassis_1x4: 'CH',
    chassis_2x3: 'CH',
    baseplate_6x4: 'PL',
    baseplate_10x6: 'PL',
    wire_1x1: 'W',
    wire_1x2: 'W',
    wire_1x3: 'W',
    wire_1x4: 'W',
    wire_1x5: 'W',
    wire_corner: 'W',
    wire_t: 'W',
  };
  const prefix = prefixMap[kind];
  const count = existing.filter((b) => b.label.startsWith(prefix)).length;
  return `${prefix}${count + 1}`;
}

interface WorkbenchState {
  projectTitle: string;
  bricks: BrickInstance[];
  historyPast: CircuitSnapshot[];
  historyFuture: CircuitSnapshot[];

  // UI & Viewport modes
  viewMode: ViewMode;
  projectionMode: 'perspective' | 'orthographic';
  cameraPreset: CameraPreset;
  cameraTrigger: number;
  showLabels: boolean;
  showBaseplate: boolean;
  soundEnabled: boolean;
  rightPanelOpen: boolean;
  shareModalOpen: boolean;
  activeChallengeId: string | null;

  // Selection & Stacking Drag
  selectedBrickId: string | null;
  clipboardBrick: BrickInstance | null;
  activeBrickColor: string;
  draggingBrickId: string | null;
  catalogDragKind: BrickKind | null;
  catalogDragRotation: 0 | 1 | 2 | 3;

  // Simulation
  isSimulating: boolean;
  simResult: CircuitSimulationResult;

  // Actions
  setProjectTitle: (title: string) => void;
  setViewMode: (mode: ViewMode) => void;
  setProjectionMode: (mode: 'perspective' | 'orthographic') => void;
  toggleProjectionMode: () => void;
  triggerCameraPreset: (preset: CameraPreset) => void;
  toggleLabels: () => void;
  toggleBaseplate: () => void;
  toggleSound: () => void;
  setRightPanelOpen: (open: boolean) => void;
  setShareModalOpen: (open: boolean) => void;
  setActiveBrickColor: (hex: string) => void;
  setDraggingBrickId: (id: string | null) => void;
  setCatalogDragKind: (kind: BrickKind | null) => void;
  rotateCatalogDrag: () => void;

  // Brick Stack Mutations
  addBrick: (kind: BrickKind, gx?: number, gz?: number, rotation?: 0 | 1 | 2 | 3) => void;
  moveBrick: (id: string, gx: number, gz: number, recordHistory?: boolean) => void;
  commitBrickMove: () => void;
  nudgeSelectedLayer: (delta: -1 | 1) => void;
  rotateSelectedBrick: () => void;
  deleteSelected: () => void;
  copySelectedBrick: () => void;
  pasteBrick: () => void;
  duplicateSelectedBrick: () => void;
  updateBrickProps: (id: string, patch: Partial<BrickInstance>) => void;
  toggleSwitch: (id: string) => void;
  setDriveMode: (id: string, mode: 'fwd' | 'stop' | 'rev') => void;
  cycleDriveMode: (id: string) => void;
  selectBrick: (id: string | null) => void;

  undo: () => void;
  redo: () => void;
  clearBoard: () => void;
  toggleSimulation: () => void;

  loadChallenge: (challengeId: string) => void;
  exitChallenge: () => void;
}

const initialHash =
  typeof window !== 'undefined' ? decodeCircuitFromHash(window.location.hash) : null;

const defaultChallenge = CHALLENGES[1]; // Switched LED Flashlight
const initialTitle = initialHash?.title ?? defaultChallenge.title;
const initialBricks = structuredClone(initialHash?.bricks ?? defaultChallenge.bricks);

const snapshotOf = (s: Pick<WorkbenchState, 'bricks'>): CircuitSnapshot => ({
  bricks: structuredClone(s.bricks),
});

export const useWorkbenchStore = create<WorkbenchState>((set, get) => ({
  projectTitle: initialTitle,
  bricks: initialBricks,
  historyPast: [],
  historyFuture: [],

  viewMode: 'builder',
  projectionMode: 'perspective',
  cameraPreset: 'iso',
  cameraTrigger: 0,
  showLabels: false, // Clean authentic LEGO aesthetic! Printed graphics on bricks already identify every part
  showBaseplate: false, // Open free-build studio floor by default — no forced giant baseplate!
  soundEnabled: true,
  rightPanelOpen: true,
  shareModalOpen: false,
  activeChallengeId: initialHash ? null : defaultChallenge.id,

  selectedBrickId: null,
  clipboardBrick: null,
  activeBrickColor: BRICK_WIRE_COLORS[0].hex,
  draggingBrickId: null,
  catalogDragKind: null,
  catalogDragRotation: 0,

  isSimulating: true,
  simResult: solveCircuit(initialBricks),

  setProjectTitle: (projectTitle) => set({ projectTitle }),
  setViewMode: (viewMode) => set({ viewMode }),
  setProjectionMode: (projectionMode) => set({ projectionMode }),
  toggleProjectionMode: () =>
    set((s) => ({
      projectionMode: s.projectionMode === 'perspective' ? 'orthographic' : 'perspective',
    })),
  triggerCameraPreset: (preset) =>
    set((s) => ({
      cameraPreset: preset,
      cameraTrigger: s.cameraTrigger + 1,
      projectionMode: preset === 'top' || preset === 'front' ? 'orthographic' : 'perspective',
    })),
  toggleLabels: () => set((s) => ({ showLabels: !s.showLabels })),
  toggleBaseplate: () => set((s) => ({ showBaseplate: !s.showBaseplate })),
  toggleSound: () =>
    set((s) => {
      const next = !s.soundEnabled;
      sfx.setEnabled(next);
      if (next) sfx.playUiClick();
      return { soundEnabled: next };
    }),
  setRightPanelOpen: (rightPanelOpen) => set({ rightPanelOpen }),
  setShareModalOpen: (shareModalOpen) => set({ shareModalOpen }),
  setActiveBrickColor: (activeBrickColor) => set({ activeBrickColor }),
  setDraggingBrickId: (draggingBrickId) => set({ draggingBrickId }),
  setCatalogDragKind: (catalogDragKind) => set({ catalogDragKind, catalogDragRotation: 0 }),
  rotateCatalogDrag: () => {
    sfx.playSwitchClick();
    set((s) => ({ catalogDragRotation: ((s.catalogDragRotation + 1) % 4) as 0 | 1 | 2 | 3 }));
  },

  addBrick: (kind, gx, gz, rotation = 0) => {
    const state = get();
    const def = BRICK_MAP[kind];
    const past = [...state.historyPast, snapshotOf(state)].slice(-MAX_HISTORY);

    const rawGx = gx ?? 9;
    const rawGz = gz ?? 6;
    const clamped = clampGridOrigin(rawGx, rawGz, kind, rotation);
    const layer = computeAutoStackLayer(kind, clamped.gx, clamped.gz, rotation, state.bricks);

    const newBrick: BrickInstance = {
      id: nextId(kind),
      kind,
      label: makeLabel(kind, state.bricks),
      gx: clamped.gx,
      gz: clamped.gz,
      layer,
      rotation,
      color: def.isWire ? state.activeBrickColor : undefined,
      resistance: def.defaultResistance,
      voltage: def.defaultVoltage,
      ledColor: def.defaultLedColor,
      switchClosed: kind === 'switch' || kind === 'pushbutton' ? true : undefined,
      driveMode: kind === 'polarity_switch' ? 'fwd' : undefined,
    };

    const bricks = [...state.bricks, newBrick];
    const nextSim = solveCircuit(bricks);
    sfx.playLegoSnap();
    syncCircuitAudio(state.simResult, nextSim, state.bricks, bricks, state.activeChallengeId, state.isSimulating);
    set({
      bricks,
      historyPast: past,
      historyFuture: [],
      selectedBrickId: newBrick.id,
      simResult: nextSim,
    });
  },

  moveBrick: (id, gx, gz, recordHistory = false) => {
    const state = get();
    const target = state.bricks.find((b) => b.id === id);
    if (!target) return;

    const clamped = clampGridOrigin(gx, gz, target.kind, target.rotation);
    const others = state.bricks.filter((b) => b.id !== id);
    const nextLayer = computeAutoStackLayer(
      target.kind,
      clamped.gx,
      clamped.gz,
      target.rotation,
      others,
    );

    if (clamped.gx === target.gx && clamped.gz === target.gz && nextLayer === target.layer) {
      return;
    }

    const bricks = state.bricks.map((b) =>
      b.id === id ? { ...b, gx: clamped.gx, gz: clamped.gz, layer: nextLayer } : b,
    );

    set({
      bricks,
      historyPast: recordHistory
        ? [...state.historyPast, snapshotOf(state)].slice(-MAX_HISTORY)
        : state.historyPast,
      historyFuture: recordHistory ? [] : state.historyFuture,
      simResult: solveCircuit(bricks),
    });
  },

  commitBrickMove: () => {
    const state = get();
    if (state.draggingBrickId) {
      sfx.playLegoSnap();
    }
    set({ draggingBrickId: null });
  },

  nudgeSelectedLayer: (delta) => {
    const state = get();
    if (!state.selectedBrickId) return;
    const target = state.bricks.find((b) => b.id === state.selectedBrickId);
    if (!target) return;

    const candidate = Math.max(0, Math.min(MAX_STACK_LAYERS - 1, target.layer + delta));
    if (candidate === target.layer) return;

    const past = [...state.historyPast, snapshotOf(state)].slice(-MAX_HISTORY);
    const bricks = state.bricks.map((b) =>
      b.id === target.id ? { ...b, layer: candidate } : b,
    );
    const nextSim = solveCircuit(bricks);
    sfx.playLegoSnap();
    syncCircuitAudio(state.simResult, nextSim, state.bricks, bricks, state.activeChallengeId, state.isSimulating);
    set({
      bricks,
      historyPast: past,
      historyFuture: [],
      simResult: nextSim,
    });
  },

  rotateSelectedBrick: () => {
    const state = get();
    if (!state.selectedBrickId) return;
    const target = state.bricks.find((b) => b.id === state.selectedBrickId);
    if (!target) return;

    const past = [...state.historyPast, snapshotOf(state)].slice(-MAX_HISTORY);
    const nextRot = ((target.rotation + 1) % 4) as 0 | 1 | 2 | 3;
    const clamped = clampGridOrigin(target.gx, target.gz, target.kind, nextRot);
    const others = state.bricks.filter((b) => b.id !== target.id);
    const nextLayer = computeAutoStackLayer(
      target.kind,
      clamped.gx,
      clamped.gz,
      nextRot,
      others,
    );

    const bricks = state.bricks.map((b) =>
      b.id === target.id
        ? { ...b, rotation: nextRot, gx: clamped.gx, gz: clamped.gz, layer: nextLayer }
        : b,
    );

    const nextSim = solveCircuit(bricks);
    sfx.playSwitchClick();
    syncCircuitAudio(state.simResult, nextSim, state.bricks, bricks, state.activeChallengeId, state.isSimulating);
    set({
      bricks,
      historyPast: past,
      historyFuture: [],
      simResult: nextSim,
    });
  },

  deleteSelected: () => {
    const state = get();
    if (!state.selectedBrickId) return;
    const past = [...state.historyPast, snapshotOf(state)].slice(-MAX_HISTORY);
    const bricks = state.bricks.filter((b) => b.id !== state.selectedBrickId);
    const nextSim = solveCircuit(bricks);
    sfx.playSwitchClick();
    syncCircuitAudio(state.simResult, nextSim, state.bricks, bricks, state.activeChallengeId, state.isSimulating);
    set({
      bricks,
      historyPast: past,
      historyFuture: [],
      selectedBrickId: null,
      simResult: nextSim,
    });
  },

  copySelectedBrick: () => {
    const state = get();
    if (!state.selectedBrickId) return;
    const target = state.bricks.find((b) => b.id === state.selectedBrickId);
    if (!target) return;
    set({ clipboardBrick: structuredClone(target) });
  },

  pasteBrick: () => {
    const state = get();
    if (!state.clipboardBrick) return;
    const src = state.clipboardBrick;
    const past = [...state.historyPast, snapshotOf(state)].slice(-MAX_HISTORY);

    // Offset slightly so the pasted brick is clearly visible & ready to drag
    const clamped = clampGridOrigin(src.gx + 1, src.gz + 1, src.kind, src.rotation);
    const layer = computeAutoStackLayer(src.kind, clamped.gx, clamped.gz, src.rotation, state.bricks);

    const clone: BrickInstance = {
      ...structuredClone(src),
      id: nextId(src.kind),
      label: makeLabel(src.kind, state.bricks),
      gx: clamped.gx,
      gz: clamped.gz,
      layer,
    };

    const bricks = [...state.bricks, clone];
    const nextSim = solveCircuit(bricks);
    sfx.playLegoSnap();
    syncCircuitAudio(state.simResult, nextSim, state.bricks, bricks, state.activeChallengeId, state.isSimulating);
    set({
      bricks,
      clipboardBrick: clone, // Repeated Ctrl+V steps cleanly diagonally!
      historyPast: past,
      historyFuture: [],
      selectedBrickId: clone.id,
      simResult: nextSim,
    });
  },

  duplicateSelectedBrick: () => {
    const { copySelectedBrick, pasteBrick } = get();
    copySelectedBrick();
    pasteBrick();
  },

  updateBrickProps: (id, patch) => {
    const state = get();
    const past = [...state.historyPast, snapshotOf(state)].slice(-MAX_HISTORY);
    const bricks = state.bricks.map((b) => (b.id === id ? { ...b, ...patch } : b));
    set({
      bricks,
      historyPast: past,
      historyFuture: [],
      simResult: solveCircuit(bricks),
    });
  },

  toggleSwitch: (id) => {
    const state = get();
    const bricks = state.bricks.map((b) =>
      b.id === id ? { ...b, switchClosed: !b.switchClosed } : b,
    );
    const nextSim = solveCircuit(bricks);
    sfx.playSwitchClick();
    syncCircuitAudio(state.simResult, nextSim, state.bricks, bricks, state.activeChallengeId, state.isSimulating);
    set({
      bricks,
      simResult: nextSim,
    });
  },

  setDriveMode: (id, mode) => {
    const state = get();
    const bricks = state.bricks.map((b) => (b.id === id ? { ...b, driveMode: mode } : b));
    const nextSim = solveCircuit(bricks);
    sfx.playSwitchClick();
    syncCircuitAudio(state.simResult, nextSim, state.bricks, bricks, state.activeChallengeId, state.isSimulating);
    set({
      bricks,
      simResult: nextSim,
    });
  },

  cycleDriveMode: (id) => {
    const order: ('fwd' | 'stop' | 'rev')[] = ['fwd', 'stop', 'rev'];
    const state = get();
    const bricks = state.bricks.map((b) => {
      if (b.id !== id) return b;
      const idx = order.indexOf(b.driveMode ?? 'stop');
      return { ...b, driveMode: order[(idx + 1) % order.length] };
    });
    const nextSim = solveCircuit(bricks);
    sfx.playSwitchClick();
    syncCircuitAudio(state.simResult, nextSim, state.bricks, bricks, state.activeChallengeId, state.isSimulating);
    set({
      bricks,
      simResult: nextSim,
    });
  },

  selectBrick: (selectedBrickId) => set({ selectedBrickId }),

  undo: () => {
    const state = get();
    if (state.historyPast.length === 0) return;
    const prev = state.historyPast[state.historyPast.length - 1];
    const past = state.historyPast.slice(0, -1);
    const future = [snapshotOf(state), ...state.historyFuture].slice(0, MAX_HISTORY);
    set({
      bricks: prev.bricks,
      historyPast: past,
      historyFuture: future,
      simResult: solveCircuit(prev.bricks),
    });
  },

  redo: () => {
    const state = get();
    if (state.historyFuture.length === 0) return;
    const next = state.historyFuture[0];
    const future = state.historyFuture.slice(1);
    const past = [...state.historyPast, snapshotOf(state)].slice(-MAX_HISTORY);
    set({
      bricks: next.bricks,
      historyPast: past,
      historyFuture: future,
      simResult: solveCircuit(next.bricks),
    });
  },

  clearBoard: () => {
    const state = get();
    const past = [...state.historyPast, snapshotOf(state)].slice(-MAX_HISTORY);
    sfx.setMotorHum(false);
    sfx.playUiClick();
    set({
      bricks: [],
      historyPast: past,
      historyFuture: [],
      selectedBrickId: null,
      activeChallengeId: null,
      simResult: solveCircuit([]),
    });
  },

  toggleSimulation: () =>
    set((s) => {
      const nextSimState = !s.isSimulating;
      const nextSim = solveCircuit(s.bricks);
      sfx.playSwitchClick();
      syncCircuitAudio(s.simResult, nextSim, s.bricks, s.bricks, s.activeChallengeId, nextSimState);
      return {
        isSimulating: nextSimState,
        simResult: nextSim,
      };
    }),

  loadChallenge: (challengeId) => {
    const ch = CHALLENGES.find((c) => c.id === challengeId);
    if (!ch) return;
    const state = get();
    const past = [...state.historyPast, snapshotOf(state)].slice(-MAX_HISTORY);
    const bricks = structuredClone(ch.bricks);
    const nextSim = solveCircuit(bricks);
    sfx.playUiClick();
    syncCircuitAudio(solveCircuit([]), nextSim, [], bricks, ch.id, true);
    set({
      projectTitle: ch.title,
      bricks,
      historyPast: past,
      historyFuture: [],
      selectedBrickId: null,
      activeChallengeId: ch.id,
      viewMode: 'builder',
      isSimulating: true,
      simResult: nextSim,
    });
  },

  exitChallenge: () => set({ activeChallengeId: null }),
}));
