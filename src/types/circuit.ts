export type BrickKind =
  | 'battery_9v'
  | 'battery_3v'
  | 'resistor'
  | 'led'
  | 'switch'
  | 'pushbutton'
  | 'polarity_switch'
  | 'buzzer'
  | 'motor'
  | 'drive_motor'
  | 'wheel_axle'
  | 'chassis_1x2'
  | 'chassis_1x3'
  | 'chassis_1x4'
  | 'chassis_2x3'
  | 'baseplate_6x4'
  | 'baseplate_10x6'
  | 'wire_1x2'
  | 'wire_1x3'
  | 'wire_1x4'
  | 'wire_1x5'
  | 'wire_corner'
  | 'wire_t'
  | 'wire_1x1';

export type BrickCategory = 'Wires' | 'Power' | 'Basic' | 'Loads' | 'Control' | 'Chassis';

export type ViewMode = 'builder' | 'schematic' | 'components';

export type CameraPreset = 'iso' | 'top' | 'front' | 'low';

export interface BrickCellDef {
  /** Local integer stud coordinate X (0-indexed) */
  dx: number;
  /** Local integer stud coordinate Z (0-indexed) */
  dz: number;
  /** Electrical terminal ID if this stud conducts vertically; undefined = insulating body */
  terminalId?: string;
  role?: 'pos' | 'neg' | 'neutral' | 'wire';
}

export interface BrickCatalogItem {
  kind: BrickKind;
  name: string;
  shortName: string;
  category: BrickCategory;
  description: string;
  isWire: boolean;
  /** Local occupied stud cells before rotation */
  cells: BrickCellDef[];
  /** Default ABS plastic color */
  bodyColor: string;
  accentColor: string;
  defaultResistance?: number;
  defaultVoltage?: number;
  defaultLedColor?: string;
  unitPriceUsd: number;
  sku: string;
}

export interface BrickInstance {
  id: string;
  kind: BrickKind;
  label: string;
  /** Integer stud column of brick bounding-box origin (0 .. BOARD_COLS - 1) */
  gx: number;
  /** Integer stud row of brick bounding-box origin (0 .. BOARD_ROWS - 1) */
  gz: number;
  /** Vertical LEGO stack layer (0 = on baseplate, 1 = stacked on layer 0, etc.) */
  layer: number;
  /** Clockwise rotation in multiples of 90 degrees (0, 1, 2, 3) */
  rotation: 0 | 1 | 2 | 3;
  /** Configurable brick parameters */
  color?: string; // Custom LEGO color (especially for conductive wire bricks)
  resistance?: number; // Ohms (for resistor)
  voltage?: number; // Volts (for battery)
  ledColor?: string; // Hex color (for LED)
  switchClosed?: boolean; // Toggle/pushbutton closed state
  driveMode?: 'fwd' | 'stop' | 'rev'; // 3-position H-Bridge polarity switch mode
}

export interface ContactLink {
  gx: number;
  gz: number;
  lowerLayer: number;
  lowerBrickId: string;
  lowerTerminalId: string;
  upperBrickId: string;
  upperTerminalId: string;
  energized: boolean;
}

export interface BrickSimTelemetry {
  brickId: string;
  voltageDrop: number; // V
  currentMa: number; // mA
  powerMw: number; // mW
  status: 'ok' | 'idle' | 'overcurrent' | 'burned' | 'short';
  /** 0..1 glow, pulse, or spin speed */
  intensity: number;
  warning?: string;
}

export interface CircuitSimulationResult {
  solved: boolean;
  hasShortCircuit: boolean;
  shortCircuitMessage?: string;
  nodeVoltages: Record<string, number>;
  pinNetMap: Record<string, number>;
  bricks: Record<string, BrickSimTelemetry>;
  contacts: ContactLink[];
  totalCurrentMa: number;
  totalPowerMw: number;
  supplyVoltage: number;
  activeWarnings: string[];
  ohmsLawSummary: string;
}

export interface ChallengeCheckResult {
  passed: boolean;
  feedback: string;
  checklist: { label: string; done: boolean }[];
}

export interface ChallengeDef {
  id: string;
  number: string;
  title: string;
  difficulty: 'Beginner' | 'Easy' | 'Intermediate';
  concept: string;
  goal: string;
  hint: string;
  bricks: BrickInstance[];
  evaluate: (bricks: BrickInstance[], sim: CircuitSimulationResult) => ChallengeCheckResult;
}

export interface CircuitSnapshot {
  bricks: BrickInstance[];
}

export const BOARD_COLS = 22; // gx: 0 .. 21 (spacious open tabletop workplane)
export const BOARD_ROWS = 14; // gz: 0 .. 13
export const MAX_STACK_LAYERS = 6;

export const BRICK_WIRE_COLORS = [
  { name: 'Red (+)', hex: '#dc2626' },
  { name: 'Blue', hex: '#2563eb' },
  { name: 'Green', hex: '#16a34a' },
  { name: 'Amber', hex: '#d97706' },
  { name: 'Slate (−)', hex: '#334155' },
  { name: 'Purple', hex: '#7c3aed' },
] as const;

export const LED_COLORS = [
  { name: 'Red', hex: '#ef4444' },
  { name: 'Green', hex: '#22c55e' },
  { name: 'Blue', hex: '#3b82f6' },
  { name: 'Yellow', hex: '#eab308' },
  { name: 'Cyan', hex: '#06b6d4' },
] as const;

export function makeTerminalKey(brickId: string, terminalId: string): string {
  return `${brickId}:${terminalId}`;
}
