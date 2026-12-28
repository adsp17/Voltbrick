import { describe, expect, it } from 'vitest';
import type { BrickInstance } from '../types/circuit';
import { CHALLENGES } from './challenges';
import { getWorldCells } from './geometry';
import { solveCircuit } from './solver';

function findVoxelCollisions(bricks: BrickInstance[]): string[] {
  const seen = new Map<string, string>();
  const collisions: string[] = [];
  for (const b of bricks) {
    for (const c of getWorldCells(b)) {
      const k = `${c.gx},${c.layer},${c.gz}`;
      if (seen.has(k)) {
        collisions.push(`Collision at ${k} between ${seen.get(k)} and ${b.id}`);
      } else {
        seen.set(k, b.id);
      }
    }
  }
  return collisions;
}

describe('VoltBrick Stacked-LEGO Circuit Solver', () => {
  it('solves Ohm’s Law via vertical stud-on-stud wire bricks (9V + 1kΩ)', () => {
    const bricks: BrickInstance[] = [
      { id: 'bat', kind: 'battery_9v', label: 'B1', gx: 2, gz: 4, layer: 0, rotation: 0, voltage: 9 },
      { id: 'res', kind: 'resistor', label: 'R1', gx: 5, gz: 4, layer: 0, rotation: 1, resistance: 1000 },
      // Stack wire bricks on Layer 1 bridging battery + (3,4) -> R1 a (5,4) and battery - (3,6) -> R1 b (5,6)
      { id: 'w1', kind: 'wire_1x3', label: 'W1', gx: 3, gz: 4, layer: 1, rotation: 0 },
      { id: 'w2', kind: 'wire_1x3', label: 'W2', gx: 3, gz: 6, layer: 1, rotation: 0 },
    ];

    expect(findVoxelCollisions(bricks)).toEqual([]);
    const res = solveCircuit(bricks);
    expect(res.solved).toBe(true);
    expect(res.hasShortCircuit).toBe(false);
    expect(res.totalCurrentMa).toBeCloseTo(8.99, 1);
    expect(res.bricks['w1'].status).toBe('ok');
  });

  it('burns out the LED in Mission 01 (Save the LED!) before resistor is added', () => {
    const m1 = CHALLENGES.find((c) => c.id === 'save-the-led')!;
    expect(findVoxelCollisions(m1.bricks)).toEqual([]);
    const res = solveCircuit(m1.bricks);
    expect(res.bricks['d1'].status).toBe('burned');
    expect(m1.evaluate(m1.bricks, res).passed).toBe(false);

    // Replacing W2 with a 330Ω Resistor Brick stacked directly on Layer 1 saves the LED!
    const fixed = m1.bricks.map((b) =>
      b.id === 'w2' ? { ...b, kind: 'resistor' as const, label: 'R1', resistance: 330 } : b,
    );
    const resFixed = solveCircuit(fixed);
    expect(resFixed.bricks['d1'].status).toBe('ok');
    expect(m1.evaluate(fixed, resFixed).passed).toBe(true);
  });

  it('passes Mission 02 (Switched LED Flashlight) and turns OFF when switch opens', () => {
    const m2 = CHALLENGES.find((c) => c.id === 'starter-led-switch')!;
    expect(findVoxelCollisions(m2.bricks)).toEqual([]);
    const resOn = solveCircuit(m2.bricks);
    expect(resOn.bricks['d1'].status).toBe('ok');
    expect(resOn.bricks['d1'].currentMa).toBeGreaterThan(15);
    expect(m2.evaluate(m2.bricks, resOn).passed).toBe(true);

    const switchedOff = m2.bricks.map((b) =>
      b.id === 's1' ? { ...b, switchClosed: false } : b,
    );
    const resOff = solveCircuit(switchedOff);
    expect(resOff.totalCurrentMa).toBeLessThan(0.1);
  });

  it('passes Mission 03 (3D Multi-Layer Parallel LED + Fan Tower) with zero collisions', () => {
    const m3 = CHALLENGES.find((c) => c.id === 'parallel-duo')!;
    expect(findVoxelCollisions(m3.bricks)).toEqual([]);
    const res = solveCircuit(m3.bricks);
    expect(res.hasShortCircuit).toBe(false);
    expect(res.bricks['d1'].status).toBe('ok');
    expect(res.bricks['m1'].status).toBe('ok');
    expect(m3.evaluate(m3.bricks, res).passed).toBe(true);
  });

  it('passes Mission 04 (Pushbutton Alarm Stack) with zero collisions', () => {
    const m4 = CHALLENGES.find((c) => c.id === 'alarm-button')!;
    expect(findVoxelCollisions(m4.bricks)).toEqual([]);
    const res = solveCircuit(m4.bricks);
    expect(res.bricks['bz1'].status).toBe('ok');
    expect(m4.evaluate(m4.bricks, res).passed).toBe(true);
  });

  it('drives Mission 05 (LEGO Rover Car) forward, stops, and reverses via H-Bridge polarity', () => {
    const m5 = CHALLENGES.find((c) => c.id === 'lego-rover-car')!;
    expect(findVoxelCollisions(m5.bricks)).toEqual([]);

    // Forward (+current)
    const resFwd = solveCircuit(m5.bricks);
    expect(resFwd.hasShortCircuit).toBe(false);
    expect(resFwd.bricks['dm1'].currentMa).toBeGreaterThan(100);
    expect(m5.evaluate(m5.bricks, resFwd).passed).toBe(true);

    // Stop (0 current)
    const stopped = m5.bricks.map((b) =>
      b.id === 'swd' ? { ...b, driveMode: 'stop' as const } : b,
    );
    const resStop = solveCircuit(stopped);
    expect(Math.abs(resStop.bricks['dm1'].currentMa)).toBeLessThan(0.1);

    // Reverse (-current)
    const reversed = m5.bricks.map((b) =>
      b.id === 'swd' ? { ...b, driveMode: 'rev' as const } : b,
    );
    const resRev = solveCircuit(reversed);
    expect(resRev.bricks['dm1'].currentMa).toBeLessThan(-100);
    expect(m5.evaluate(reversed, resRev).passed).toBe(true);
  });

  it('detects direct short circuit when a Wire Brick bridges battery + and −', () => {
    const bricks: BrickInstance[] = [
      { id: 'bat', kind: 'battery_9v', label: 'B1', gx: 2, gz: 4, layer: 0, rotation: 0, voltage: 9 },
      { id: 'shortW', kind: 'wire_1x3', label: 'W1', gx: 3, gz: 4, layer: 1, rotation: 1 },
    ];
    const res = solveCircuit(bricks);
    expect(res.hasShortCircuit).toBe(true);
    expect(res.bricks['bat'].status).toBe('short');
  });
});
