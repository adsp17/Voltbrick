import {
  BOARD_COLS,
  BOARD_ROWS,
  MAX_STACK_LAYERS,
  type BrickCellDef,
  type BrickInstance,
  type BrickKind,
} from '../types/circuit';
import { BRICK_MAP } from './catalog';

export const STUD_PITCH = 1.0;
export const BASEPLATE_SLAB_HEIGHT = 0.3;
export const BRICK_HEIGHT = 0.78;
export const STUD_HEIGHT = 0.16;
/** Ground clearance height for chunky off-road LEGO wheel axles so rubber tires kiss y=0 cleanly */
export const VEHICLE_WHEEL_CLEARANCE = 0.54;

export function getFloorY(showBaseplate: boolean): number {
  return showBaseplate ? BASEPLATE_SLAB_HEIGHT : 0;
}

export interface RotatedCell extends BrickCellDef {
  /** Normalized non-negative local grid offset after rotation */
  rx: number;
  rz: number;
}

export interface WorldBrickCell extends RotatedCell {
  gx: number;
  gz: number;
  layer: number;
}

/**
 * Rotates a brick's local cells clockwise (in XZ plane) and normalizes them so min rx = 0, min rz = 0.
 * rot=0: East (+X), rot=1: South (+Z), rot=2: West (-X), rot=3: North (-Z)
 */
export function getRotatedCells(kind: BrickKind, rotation: 0 | 1 | 2 | 3): {
  cells: RotatedCell[];
  width: number;
  depth: number;
} {
  const def = BRICK_MAP[kind];
  const raw = def.cells.map((c) => {
    let rx = c.dx;
    let rz = c.dz;
    if (rotation === 1) {
      rx = -c.dz;
      rz = c.dx;
    } else if (rotation === 2) {
      rx = -c.dx;
      rz = -c.dz;
    } else if (rotation === 3) {
      rx = c.dz;
      rz = -c.dx;
    }
    return { ...c, rx, rz };
  });

  const minX = Math.min(...raw.map((c) => c.rx));
  const minZ = Math.min(...raw.map((c) => c.rz));
  const normalized = raw.map((c) => ({
    ...c,
    rx: c.rx - minX,
    rz: c.rz - minZ,
  }));

  const width = Math.max(...normalized.map((c) => c.rx)) + 1;
  const depth = Math.max(...normalized.map((c) => c.rz)) + 1;
  return { cells: normalized, width, depth };
}

export function getWorldCells(brick: BrickInstance): WorldBrickCell[] {
  const { cells } = getRotatedCells(brick.kind, brick.rotation);
  return cells.map((c) => ({
    ...c,
    gx: brick.gx + c.rx,
    gz: brick.gz + c.rz,
    layer: brick.layer,
  }));
}

/** Converts integer stud coordinates (gx, gz) to centered Three.js world (wx, wz) */
export function studToWorldXZ(gx: number, gz: number): { wx: number; wz: number } {
  return {
    wx: gx - BOARD_COLS / 2 + 0.5,
    wz: gz - BOARD_ROWS / 2 + 0.5,
  };
}

/** Converts Three.js world (wx, wz) to integer stud index */
export function worldToStudXZ(wx: number, wz: number): { gx: number; gz: number } {
  return {
    gx: Math.floor(wx + BOARD_COLS / 2),
    gz: Math.floor(wz + BOARD_ROWS / 2),
  };
}

/** Returns bottom Y height in world space for a given stack layer */
export function layerToBottomY(layer: number, floorY = 0): number {
  return floorY + layer * BRICK_HEIGHT;
}

/** Open infinite tabletop grid: simply snaps brick origin to nearest integer stud without artificial walls! */
export function clampGridOrigin(
  gx: number,
  gz: number,
  _kind: BrickKind,
  _rotation: 0 | 1 | 2 | 3,
): { gx: number; gz: number } {
  return {
    gx: Math.round(gx),
    gz: Math.round(gz),
  };
}

/**
 * Automatic LEGO stacking: computes the lowest non-overlapping stack layer
 * for a brick placed at (gx, gz) given all other bricks currently on the board.
 */
export function computeAutoStackLayer(
  kind: BrickKind,
  gx: number,
  gz: number,
  rotation: 0 | 1 | 2 | 3,
  otherBricks: BrickInstance[],
): number {
  const { cells } = getRotatedCells(kind, rotation);
  const targetCoords = new Set(cells.map((c) => `${gx + c.rx},${gz + c.rz}`));

  let highestLayer = -1;
  for (const other of otherBricks) {
    const oCells = getWorldCells(other);
    for (const oc of oCells) {
      if (targetCoords.has(`${oc.gx},${oc.gz}`)) {
        if (oc.layer > highestLayer) highestLayer = oc.layer;
      }
    }
  }

  return Math.min(MAX_STACK_LAYERS - 1, highestLayer + 1);
}

/** Returns true if placing `brick` at `targetLayer` would overlap any other brick's voxel */
export function wouldCollideAtLayer(
  brick: BrickInstance,
  targetLayer: number,
  allBricks: BrickInstance[],
): boolean {
  const { cells } = getRotatedCells(brick.kind, brick.rotation);
  const myCoords = new Set(cells.map((c) => `${brick.gx + c.rx},${targetLayer},${brick.gz + c.rz}`));

  for (const other of allBricks) {
    if (other.id === brick.id) continue;
    for (const oc of getWorldCells(other)) {
      if (myCoords.has(`${oc.gx},${oc.layer},${oc.gz}`)) {
        return true;
      }
    }
  }
  return false;
}

/** Returns true if any other brick is stacked directly above any stud cell of `brick` */
export function hasBrickStackedAbove(brick: BrickInstance, allBricks: BrickInstance[]): boolean {
  const myCells = getWorldCells(brick);
  const myFootprint = new Set(myCells.map((c) => `${c.gx},${c.gz}`));

  for (const other of allBricks) {
    if (other.id === brick.id || other.layer <= brick.layer) continue;
    const oCells = getWorldCells(other);
    for (const oc of oCells) {
      if (myFootprint.has(`${oc.gx},${oc.gz}`)) {
        return true;
      }
    }
  }
  return false;
}

export interface VehicleGroup {
  motorId: string;
  brickIds: Set<string>;
  /** Axis along which the wheels roll: 'x' when motor rot is 1 or 3, 'z' when rot is 0 or 2 */
  axis: 'x' | 'z';
  /** Maximum travel distance allowed in negative & positive direction before hitting baseplate edge */
  minOffset: number;
  maxOffset: number;
}

/**
 * Finds mechanically connected LEGO assemblies containing a `drive_motor` brick.
 * Bricks are connected if they touch vertically (layer <-> layer+1 at any shared (gx,gz) stud).
 */
export function findVehicleGroups(bricks: BrickInstance[]): VehicleGroup[] {
  const motors = bricks.filter((b) => b.kind === 'drive_motor');
  if (motors.length === 0) return [];

  // Map voxel "(gx,layer,gz)" -> brickId
  const voxelOwner = new Map<string, string>();
  const cellsByBrick = new Map<string, WorldBrickCell[]>();
  for (const b of bricks) {
    const wc = getWorldCells(b);
    cellsByBrick.set(b.id, wc);
    for (const c of wc) {
      voxelOwner.set(`${c.gx},${c.layer},${c.gz}`, b.id);
    }
  }

  // Build mechanical adjacency graph (vertical stud-to-clutch locking)
  const adj = new Map<string, Set<string>>();
  for (const b of bricks) adj.set(b.id, new Set());
  for (const b of bricks) {
    for (const c of cellsByBrick.get(b.id) ?? []) {
      const above = voxelOwner.get(`${c.gx},${c.layer + 1},${c.gz}`);
      if (above && above !== b.id) {
        adj.get(b.id)!.add(above);
        adj.get(above)!.add(b.id);
      }
    }
  }

  const visited = new Set<string>();
  const groups: VehicleGroup[] = [];

  for (const m of motors) {
    if (visited.has(m.id)) continue;
    const brickIds = new Set<string>();
    const queue = [m.id];
    visited.add(m.id);
    while (queue.length > 0) {
      const cur = queue.shift()!;
      brickIds.add(cur);
      for (const nxt of adj.get(cur) ?? []) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push(nxt);
        }
      }
    }

    const axis: 'x' | 'z' = m.rotation === 1 || m.rotation === 3 ? 'x' : 'z';
    let minCoord = Infinity;
    let maxCoord = -Infinity;
    for (const id of brickIds) {
      for (const c of cellsByBrick.get(id) ?? []) {
        const v = axis === 'x' ? c.gx : c.gz;
        if (v < minCoord) minCoord = v;
        if (v > maxCoord) maxCoord = v;
      }
    }

    // Open infinite tabletop track: generous ±20 stud travel range forward & reverse
    groups.push({
      motorId: m.id,
      brickIds,
      axis,
      minOffset: -20,
      maxOffset: 20,
    });
  }

  return groups;
}

/** Returns bounding box center in world coordinates for rendering labels & selection halos */
export function getBrickWorldCenter(brick: BrickInstance): { x: number; y: number; z: number; w: number; d: number } {
  const { width, depth } = getRotatedCells(brick.kind, brick.rotation);
  const start = studToWorldXZ(brick.gx, brick.gz);
  return {
    x: start.wx + (width - 1) / 2,
    y: layerToBottomY(brick.layer) + BRICK_HEIGHT / 2,
    z: start.wz + (depth - 1) / 2,
    w: width,
    d: depth,
  };
}
