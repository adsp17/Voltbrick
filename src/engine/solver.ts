import {
  makeTerminalKey,
  type BrickInstance,
  type BrickSimTelemetry,
  type CircuitSimulationResult,
  type ContactLink,
} from '../types/circuit';
import { BRICK_MAP, formatResistance } from './catalog';
import { getWorldCells } from './geometry';

class UnionFind {
  parent = new Map<string, string>();

  add(x: string) {
    if (!this.parent.has(x)) this.parent.set(x, x);
  }

  find(x: string): string {
    this.add(x);
    let root = x;
    while (this.parent.get(root) !== root) {
      root = this.parent.get(root)!;
    }
    let curr = x;
    while (curr !== root) {
      const next = this.parent.get(curr)!;
      this.parent.set(curr, root);
      curr = next;
    }
    return root;
  }

  union(a: string, b: string) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }
}

function getLedForwardVoltage(hex = '#ef4444'): number {
  const lower = hex.toLowerCase();
  if (lower.includes('3b82f6') || lower.includes('06b6d4')) return 2.8;
  if (lower.includes('22c55e')) return 2.1;
  if (lower.includes('eab308')) return 2.0;
  return 1.85;
}

function solveLinearSystem(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  if (n === 0) return [];
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(M[r][col]);
      if (v > maxVal) {
        maxVal = v;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-14) {
      M[col][col] = 1e-12;
    } else if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }

    const pivot = M[col][col];
    for (let r = col + 1; r < n; r++) {
      const factor = M[r][col] / pivot;
      if (Math.abs(factor) < 1e-18) continue;
      for (let c = col; c <= n; c++) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }

  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let sum = M[r][n];
    for (let c = r + 1; c < n; c++) {
      sum -= M[r][c] * x[c];
    }
    x[r] = sum / M[r][r];
    if (!Number.isFinite(x[r])) return null;
  }
  return x;
}

interface BranchModel {
  brick: BrickInstance;
  pin0Id: string;
  pin1Id: string;
  n0: number;
  n1: number;
  kind: 'voltage_source' | 'resistor' | 'led_on' | 'led_off';
  resistance: number;
  sourceV: number;
}

function runNodalPass(
  netCount: number,
  groundNet: number,
  branches: BranchModel[],
): number[] | null {
  const idxMap = new Map<number, number>();
  let dim = 0;
  for (let net = 0; net < netCount; net++) {
    if (net === groundNet) continue;
    idxMap.set(net, dim++);
  }
  if (dim === 0) return new Array(netCount).fill(0);

  const G: number[][] = Array.from({ length: dim }, () => new Array(dim).fill(0));
  const I: number[] = new Array(dim).fill(0);

  for (let i = 0; i < dim; i++) {
    G[i][i] += 1e-10;
  }

  const addStamp = (n0: number, n1: number, resistance: number, sourceV: number) => {
    if (n0 === n1) return;
    const g = 1 / Math.max(resistance, 0.01);
    const i0 = idxMap.get(n0);
    const i1 = idxMap.get(n1);

    if (i0 !== undefined) G[i0][i0] += g;
    if (i1 !== undefined) G[i1][i1] += g;
    if (i0 !== undefined && i1 !== undefined) {
      G[i0][i1] -= g;
      G[i1][i0] -= g;
    }

    if (sourceV !== 0) {
      const inorton = sourceV * g;
      if (i0 !== undefined) I[i0] += inorton;
      if (i1 !== undefined) I[i1] -= inorton;
    }
  };

  for (const br of branches) {
    addStamp(br.n0, br.n1, br.resistance, br.sourceV);
  }

  const solved = solveLinearSystem(G, I);
  if (!solved) return null;

  const voltages = new Array<number>(netCount).fill(0);
  for (let net = 0; net < netCount; net++) {
    voltages[net] = net === groundNet ? 0 : solved[idxMap.get(net)!];
  }
  return voltages;
}

/**
 * Pure Stacked-LEGO DC Circuit Solver:
 * Discovers electrical connections automatically whenever conductive studs stack vertically
 * (layer Y stud <-> layer Y+1 clutch) and runs Modified Nodal Analysis.
 */
export function solveCircuit(bricks: BrickInstance[]): CircuitSimulationResult {
  const uf = new UnionFind();

  // Map 3D voxel "(gx,layer,gz)" -> { brickId, terminalId }
  const terminalVoxelMap = new Map<string, { brickId: string; terminalId: string }>();

  for (const brick of bricks) {
    const worldCells = getWorldCells(brick);
    for (const c of worldCells) {
      if (!c.terminalId) continue;
      const key = makeTerminalKey(brick.id, c.terminalId);
      uf.add(key);
      terminalVoxelMap.set(`${c.gx},${c.layer},${c.gz}`, {
        brickId: brick.id,
        terminalId: c.terminalId,
      });
    }
  }

  // Vertical stud-to-clutch stacking contacts: (gx, layer, gz) <-> (gx, layer + 1, gz)
  const contacts: ContactLink[] = [];
  for (const [voxelKey, lower] of terminalVoxelMap.entries()) {
    const [gxStr, layerStr, gzStr] = voxelKey.split(',');
    const gx = Number(gxStr);
    const layer = Number(layerStr);
    const gz = Number(gzStr);

    const upper = terminalVoxelMap.get(`${gx},${layer + 1},${gz}`);
    if (upper && upper.brickId !== lower.brickId) {
      uf.union(
        makeTerminalKey(lower.brickId, lower.terminalId),
        makeTerminalKey(upper.brickId, upper.terminalId),
      );
      contacts.push({
        gx,
        gz,
        lowerLayer: layer,
        lowerBrickId: lower.brickId,
        lowerTerminalId: lower.terminalId,
        upperBrickId: upper.brickId,
        upperTerminalId: upper.terminalId,
        energized: false,
      });
    }
  }

  // Assign contiguous net IDs
  const rootToNet = new Map<string, number>();
  const pinNetMap: Record<string, number> = {};
  let netCount = 0;
  for (const key of uf.parent.keys()) {
    const root = uf.find(key);
    if (!rootToNet.has(root)) {
      rootToNet.set(root, netCount++);
    }
    pinNetMap[key] = rootToNet.get(root)!;
  }

  const batteries = bricks.filter((b) => b.kind === 'battery_9v' || b.kind === 'battery_3v');
  const groundNet =
    batteries.length > 0 ? (pinNetMap[makeTerminalKey(batteries[0].id, 'neg')] ?? 0) : 0;

  const ledState = new Map<string, boolean>();
  for (const b of bricks) {
    if (b.kind === 'led') ledState.set(b.id, true);
  }

  const buildBranches = (): BranchModel[] => {
    const list: BranchModel[] = [];
    for (const brick of bricks) {
      const def = BRICK_MAP[brick.kind];
      if (
        def.isWire ||
        brick.kind === 'wheel_axle' ||
        brick.kind.startsWith('chassis_') ||
        brick.kind.startsWith('baseplate_')
      )
        continue;

      // 4-terminal DPDT H-Bridge Polarity Switch (Forward / Stop / Reverse)
      if (brick.kind === 'polarity_switch') {
        const mode = brick.driveMode ?? 'stop';
        const nInA = pinNetMap[makeTerminalKey(brick.id, 'in_a')];
        const nInB = pinNetMap[makeTerminalKey(brick.id, 'in_b')];
        const nOutA = pinNetMap[makeTerminalKey(brick.id, 'out_a')];
        const nOutB = pinNetMap[makeTerminalKey(brick.id, 'out_b')];

        if (mode === 'fwd') {
          list.push({ brick, pin0Id: 'in_a', pin1Id: 'out_a', n0: nInA, n1: nOutA, kind: 'resistor', resistance: 0.05, sourceV: 0 });
          list.push({ brick, pin0Id: 'in_b', pin1Id: 'out_b', n0: nInB, n1: nOutB, kind: 'resistor', resistance: 0.05, sourceV: 0 });
        } else if (mode === 'rev') {
          list.push({ brick, pin0Id: 'in_a', pin1Id: 'out_b', n0: nInA, n1: nOutB, kind: 'resistor', resistance: 0.05, sourceV: 0 });
          list.push({ brick, pin0Id: 'in_b', pin1Id: 'out_a', n0: nInB, n1: nOutA, kind: 'resistor', resistance: 0.05, sourceV: 0 });
        } else {
          list.push({ brick, pin0Id: 'in_a', pin1Id: 'out_a', n0: nInA, n1: nOutA, kind: 'resistor', resistance: 1e8, sourceV: 0 });
          list.push({ brick, pin0Id: 'in_b', pin1Id: 'out_b', n0: nInB, n1: nOutB, kind: 'resistor', resistance: 1e8, sourceV: 0 });
        }
        continue;
      }

      const uniqueTerms = Array.from(
        new Set(def.cells.map((c) => c.terminalId).filter((t): t is string => Boolean(t))),
      );
      if (uniqueTerms.length < 2) continue;

      const [pin0Id, pin1Id] = uniqueTerms;
      const n0 = pinNetMap[makeTerminalKey(brick.id, pin0Id)];
      const n1 = pinNetMap[makeTerminalKey(brick.id, pin1Id)];

      switch (brick.kind) {
        case 'battery_9v':
        case 'battery_3v': {
          const v = brick.voltage ?? def.defaultVoltage ?? 9;
          list.push({
            brick,
            pin0Id,
            pin1Id,
            n0,
            n1,
            kind: 'voltage_source',
            resistance: 1.0,
            sourceV: v,
          });
          break;
        }
        case 'resistor': {
          const r = Math.max(10, brick.resistance ?? def.defaultResistance ?? 330);
          list.push({ brick, pin0Id, pin1Id, n0, n1, kind: 'resistor', resistance: r, sourceV: 0 });
          break;
        }
        case 'switch':
        case 'pushbutton': {
          const r = brick.switchClosed ? 0.05 : 1e8;
          list.push({ brick, pin0Id, pin1Id, n0, n1, kind: 'resistor', resistance: r, sourceV: 0 });
          break;
        }
        case 'buzzer': {
          list.push({ brick, pin0Id, pin1Id, n0, n1, kind: 'resistor', resistance: 120, sourceV: 0 });
          break;
        }
        case 'motor':
        case 'drive_motor': {
          list.push({ brick, pin0Id, pin1Id, n0, n1, kind: 'resistor', resistance: 60, sourceV: 0 });
          break;
        }
        case 'led': {
          const vf = getLedForwardVoltage(brick.ledColor ?? def.defaultLedColor);
          if (ledState.get(brick.id)) {
            list.push({ brick, pin0Id, pin1Id, n0, n1, kind: 'led_on', resistance: 15, sourceV: vf });
          } else {
            list.push({ brick, pin0Id, pin1Id, n0, n1, kind: 'led_off', resistance: 1e7, sourceV: 0 });
          }
          break;
        }
      }
    }
    return list;
  };

  let branches = buildBranches();
  let netVoltages = runNodalPass(netCount, groundNet, branches);

  if (!netVoltages) {
    return {
      solved: false,
      hasShortCircuit: false,
      nodeVoltages: {},
      pinNetMap,
      bricks: {},
      contacts,
      totalCurrentMa: 0,
      totalPowerMw: 0,
      supplyVoltage: 0,
      activeWarnings: ['Unable to solve circuit topology.'],
      ohmsLawSummary: 'Stack conductive Wire Bricks onto component studs to build a circuit.',
    };
  }

  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    for (const br of branches) {
      if (br.brick.kind !== 'led') continue;
      const vdrop = netVoltages[br.n0] - netVoltages[br.n1];
      const vf = getLedForwardVoltage(br.brick.ledColor);
      const isOn = ledState.get(br.brick.id) ?? false;

      if (isOn) {
        const currentA = (vdrop - vf) / br.resistance;
        if (currentA < 1e-5) {
          ledState.set(br.brick.id, false);
          changed = true;
        }
      } else if (vdrop > vf + 0.05) {
        ledState.set(br.brick.id, true);
        changed = true;
      }
    }
    if (!changed) break;
    branches = buildBranches();
    netVoltages = runNodalPass(netCount, groundNet, branches) ?? netVoltages;
  }

  const nodeVoltages: Record<string, number> = {};
  for (const [pinKey, netId] of Object.entries(pinNetMap)) {
    nodeVoltages[pinKey] = Number((netVoltages[netId] ?? 0).toFixed(3));
  }

  const brickTelemetry: Record<string, BrickSimTelemetry> = {};
  const activeWarnings: string[] = [];
  let hasShortCircuit = false;
  let shortCircuitMessage: string | undefined;
  let totalCurrentMa = 0;
  let totalPowerMw = 0;
  let supplyVoltage = 0;

  // Track which nets carry real current (>= 0.25 mA) so wire bricks & studs light up accurately!
  const netMaxCurrentMa = new Map<number, number>();
  const bumpNetCurrent = (netId: number, ma: number) => {
    const prev = netMaxCurrentMa.get(netId) ?? 0;
    if (ma > prev) netMaxCurrentMa.set(netId, ma);
  };

  for (const br of branches) {
    const v0 = netVoltages[br.n0];
    const v1 = netVoltages[br.n1];
    const vDrop = v0 - v1;

    let currentA = 0;
    if (br.n0 !== br.n1) {
      if (br.kind === 'voltage_source') {
        currentA = (br.sourceV - vDrop) / br.resistance;
      } else if (br.kind === 'led_on') {
        const vf = getLedForwardVoltage(br.brick.ledColor);
        currentA = Math.max(0, (vDrop - vf) / br.resistance);
      } else {
        currentA = vDrop / br.resistance;
      }
    } else if (br.kind === 'voltage_source') {
      currentA = br.sourceV / br.resistance;
      hasShortCircuit = true;
      shortCircuitMessage = `Short circuit across ${br.brick.label}! Separate + and − with a resistor or load.`;
    }

    const absMa = Math.abs(currentA * 1000);
    const powerMw =
      Math.abs(currentA * (br.kind === 'voltage_source' ? br.sourceV : vDrop)) * 1000;

    if (absMa >= 0.25) {
      bumpNetCurrent(br.n0, absMa);
      bumpNetCurrent(br.n1, absMa);
    }

    let status: BrickSimTelemetry['status'] = absMa > 0.25 ? 'ok' : 'idle';
    let intensity = 0;
    let warning: string | undefined;

    if (br.kind === 'voltage_source') {
      supplyVoltage = Math.max(supplyVoltage, br.sourceV);
      totalCurrentMa += absMa;
      totalPowerMw += powerMw;
      if (absMa > 1500) {
        status = 'short';
        hasShortCircuit = true;
        warning = `${br.brick.label} is short-circuited (${(absMa / 1000).toFixed(1)} A)!`;
        shortCircuitMessage = warning;
        activeWarnings.push(warning);
      }
    } else if (br.brick.kind === 'led') {
      if (absMa > 35) {
        status = 'burned';
        intensity = 0;
        warning = `${br.brick.label} burned out (${absMa.toFixed(0)} mA > 35 mA max)! Replace the direct wire with a 330Ω Resistor Brick.`;
        activeWarnings.push(warning);
      } else if (absMa > 25) {
        status = 'overcurrent';
        intensity = 1;
        warning = `${br.brick.label} is running hot (${absMa.toFixed(1)} mA). A 330Ω Resistor Brick is safer.`;
        activeWarnings.push(warning);
      } else if (absMa >= 0.5) {
        status = 'ok';
        intensity = Math.min(1, Math.max(0.25, absMa / 20));
      } else if (vDrop < -1.0) {
        status = 'idle';
        warning = `${br.brick.label} is reversed — press R twice to flip + and −.`;
      }
    } else if (br.brick.kind === 'motor' || br.brick.kind === 'drive_motor') {
      intensity = absMa >= 3 ? Math.min(1, absMa / 120) : 0;
      status = intensity > 0 ? 'ok' : 'idle';
    } else if (br.brick.kind === 'buzzer') {
      intensity = absMa >= 4 ? Math.min(1, absMa / 60) : 0;
      status = intensity > 0 ? 'ok' : 'idle';
    } else if (br.brick.kind === 'resistor') {
      if (powerMw > 500) {
        status = 'overcurrent';
        warning = `${br.brick.label} dissipating ${(powerMw / 1000).toFixed(2)}W (> 0.5W)!`;
        activeWarnings.push(warning);
      } else {
        intensity = absMa > 0.25 ? Math.min(1, absMa / 30) : 0;
      }
    }

    brickTelemetry[br.brick.id] = {
      brickId: br.brick.id,
      voltageDrop: Number(vDrop.toFixed(2)),
      currentMa: Number((currentA * 1000).toFixed(2)),
      powerMw: Number(powerMw.toFixed(1)),
      status,
      intensity,
      warning,
    };
  }

  // Telemetry for all Conductive Wire Bricks (glow copper traces when carrying current!)
  for (const brick of bricks) {
    if (!BRICK_MAP[brick.kind].isWire) continue;
    const netId = pinNetMap[makeTerminalKey(brick.id, 'wire')];
    const netMa = netMaxCurrentMa.get(netId) ?? 0;
    const v = netVoltages[netId] ?? 0;
    const active = netMa >= 0.25;
    brickTelemetry[brick.id] = {
      brickId: brick.id,
      voltageDrop: Number(v.toFixed(2)),
      currentMa: Number(netMa.toFixed(2)),
      powerMw: 0,
      status: active ? 'ok' : 'idle',
      intensity: active ? Math.min(1, Math.max(0.35, netMa / 25)) : 0,
    };
  }

  // Mark energized stud contact rings
  for (const c of contacts) {
    const netId = pinNetMap[makeTerminalKey(c.lowerBrickId, c.lowerTerminalId)];
    c.energized = (netMaxCurrentMa.get(netId) ?? 0) >= 0.25;
  }

  let ohmsLawSummary = 'Stack Conductive Wire Bricks onto component studs to complete a loop.';
  if (batteries.length > 0 && totalCurrentMa > 0.25) {
    // Check if an energized LED is in the circuit so we teach the accurate LED Ohm's Law formula:
    // I = (Vs - Vf) / R  instead of a misleading apparent total resistance!
    const litLeds = bricks.filter(
      (b) =>
        b.kind === 'led' &&
        (brickTelemetry[b.id]?.status === 'ok' || brickTelemetry[b.id]?.status === 'overcurrent') &&
        Math.abs(brickTelemetry[b.id]?.currentMa ?? 0) >= 0.5,
    );
    const activeResistors = bricks.filter(
      (b) => b.kind === 'resistor' && Math.abs(brickTelemetry[b.id]?.currentMa ?? 0) >= 0.5,
    );

    if (litLeds.length === 1 && activeResistors.length === 1) {
      const vf = getLedForwardVoltage(litLeds[0].ledColor);
      const rVal = activeResistors[0].resistance ?? 330;
      const vNet = Math.max(0, supplyVoltage - vf);
      ohmsLawSummary = `I = (V − Vf) / R  →  ${totalCurrentMa.toFixed(1)} mA = (${supplyVoltage.toFixed(1)} − ${vf.toFixed(1)}) V / ${formatResistance(rVal)}`;
      if (vNet <= 0) {
        ohmsLawSummary = `Vs (${supplyVoltage.toFixed(1)}V) ≤ Vf (${vf.toFixed(1)}V) — LED won't conduct.`;
      }
    } else if (litLeds.length === 1) {
      const vf = getLedForwardVoltage(litLeds[0].ledColor);
      const vNet = Math.max(0, supplyVoltage - vf);
      const rEq = vNet / (totalCurrentMa / 1000);
      ohmsLawSummary = `I = (V − Vf) / R  →  ${totalCurrentMa.toFixed(1)} mA = (${supplyVoltage.toFixed(1)} − ${vf.toFixed(1)}) V / ${formatResistance(rEq)}`;
    } else {
      const rEq = supplyVoltage / (totalCurrentMa / 1000);
      ohmsLawSummary = `I = V / R  →  ${totalCurrentMa.toFixed(1)} mA = ${supplyVoltage.toFixed(1)} V / ${formatResistance(rEq)}`;
    }
  } else if (batteries.length > 0) {
    ohmsLawSummary = 'Open circuit (0 mA) — stack Wire Bricks across studs or toggle Switch ON.';
  }

  return {
    solved: true,
    hasShortCircuit,
    shortCircuitMessage,
    nodeVoltages,
    pinNetMap,
    bricks: brickTelemetry,
    contacts,
    totalCurrentMa: Number(totalCurrentMa.toFixed(2)),
    totalPowerMw: Number(totalPowerMw.toFixed(1)),
    supplyVoltage,
    activeWarnings,
    ohmsLawSummary,
  };
}
