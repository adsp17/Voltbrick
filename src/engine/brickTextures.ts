import * as THREE from 'three';
import type { BrickKind } from '../types/circuit';
import { BRICK_MAP, formatResistance, getResistorBands } from './catalog';

export interface BrickDecalSet {
  top: THREE.CanvasTexture;
  side: THREE.CanvasTexture;
}

const textureCache = new Map<string, BrickDecalSet>();

interface DecalOptions {
  kind: BrickKind;
  bodyColor: string;
  resistance?: number;
  voltage?: number;
  ledColor?: string;
  switchClosed?: boolean;
  driveMode?: 'fwd' | 'stop' | 'rev';
  energized?: boolean;
  burned?: boolean;
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function drawSideIcon(ctx: CanvasRenderingContext2D, w: number, h: number, opts: DecalOptions) {
  const { kind, bodyColor, resistance, voltage, ledColor, switchClosed, energized, burned } = opts;
  const isLightBody = bodyColor === '#f8fafc';
  const fg = isLightBody ? '#0f172a' : '#ffffff';
  const muted = isLightBody ? '#475569' : 'rgba(255,255,255,0.75)';

  // Base ABS background
  ctx.fillStyle = bodyColor;
  ctx.fillRect(0, 0, w, h);

  // Subtle LEGO molded bevel frame
  ctx.strokeStyle = isLightBody ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  // Crisp printed graphic band across center of brick side
  const cy = h / 2;

  if (kind.startsWith('chassis_') || kind.startsWith('baseplate_')) {
    ctx.fillStyle = isLightBody ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.16)';
    ctx.fillRect(16, h - 42, w - 32, 14);
    return;
  }

  if (kind.startsWith('wire_')) {
    // Copper / glowing busbar line printed across the side face
    ctx.fillStyle = energized ? '#fde047' : '#fbbf24';
    ctx.fillRect(28, cy - 11, w - 56, 22);
    // Gold end contact dots
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(44, cy, 18, 0, Math.PI * 2);
    ctx.arc(w - 44, cy, 18, 0, Math.PI * 2);
    ctx.fill();
    // Printed tiny bolt glyph
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 26px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(energized ? '⚡ BUS' : 'WIRE', w / 2, cy + 1);
    return;
  }

  // Component side markings!
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (kind === 'battery_9v' || kind === 'battery_3v') {
    // Yellow/blue energy stripe
    ctx.fillStyle = kind === 'battery_9v' ? '#f59e0b' : '#38bdf8';
    ctx.fillRect(16, 16, w * 0.34, h - 32);

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 54px Inter, sans-serif';
    ctx.fillText(`${voltage ?? (kind === 'battery_9v' ? 9 : 3)}V`, 16 + (w * 0.34) / 2, cy + 2);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 34px Inter, sans-serif';
    ctx.fillText('⚡ POWER', w * 0.68, cy - 16);

    ctx.font = '700 26px JetBrains Mono, monospace';
    ctx.fillStyle = '#f87171';
    ctx.fillText('+ POS', w * 0.56, cy + 28);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('− NEG', w * 0.80, cy + 28);
    return;
  }

  if (kind === 'resistor') {
    const r = resistance ?? 330;
    const bands = getResistorBands(r);

    // White printed badge pill
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.roundRect(26, 22, w - 52, h - 44, 16);
    ctx.fill();

    // Classic IEC zigzag graphic on left
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(46, cy);
    ctx.lineTo(74, cy);
    ctx.lineTo(88, cy - 22);
    ctx.lineTo(110, cy + 22);
    ctx.lineTo(132, cy - 22);
    ctx.lineTo(154, cy + 22);
    ctx.lineTo(168, cy);
    ctx.lineTo(194, cy);
    ctx.stroke();

    // 4 Color Code Stripes
    bands.forEach((hex, idx) => {
      ctx.fillStyle = hex;
      ctx.fillRect(212 + idx * 24, 34, 15, h - 68);
    });

    // Value label
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 42px JetBrains Mono, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(formatResistance(r), w - 42, cy + 2);
    return;
  }

  if (kind === 'led') {
    // Polarity markers on left & right ends
    ctx.fillStyle = '#ef4444';
    ctx.font = '900 50px Inter, sans-serif';
    ctx.fillText('+', 58, cy + 2);

    ctx.fillStyle = '#334155';
    ctx.fillText('−', w - 58, cy + 2);

    // Diode schematic triangle + bar in center
    ctx.fillStyle = burned ? '#1e293b' : (ledColor ?? '#ef4444');
    ctx.beginPath();
    ctx.moveTo(w / 2 - 42, cy - 34);
    ctx.lineTo(w / 2 + 22, cy);
    ctx.lineTo(w / 2 - 42, cy + 34);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(w / 2 + 24, cy - 34);
    ctx.lineTo(w / 2 + 24, cy + 34);
    ctx.stroke();

    // Light rays
    ctx.strokeStyle = burned ? '#64748b' : (ledColor ?? '#ef4444');
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(w / 2 + 40, cy - 18);
    ctx.lineTo(w / 2 + 64, cy - 36);
    ctx.moveTo(w / 2 + 48, cy + 2);
    ctx.lineTo(w / 2 + 74, cy - 14);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = '800 22px Inter, sans-serif';
    ctx.fillText(burned ? 'BURNED' : 'LED', w / 2 - 12, h - 22);
    return;
  }

  if (kind === 'switch' || kind === 'pushbutton') {
    ctx.strokeStyle = fg;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(48, cy);
    ctx.lineTo(130, cy);
    ctx.moveTo(w - 130, cy);
    ctx.lineTo(w - 48, cy);
    ctx.stroke();

    // Pivot dots
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(130, cy, 11, 0, Math.PI * 2);
    ctx.arc(w - 130, cy, 11, 0, Math.PI * 2);
    ctx.fill();

    // Switch blade
    ctx.strokeStyle = switchClosed ? '#4ade80' : '#fca5a5';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(130, cy);
    ctx.lineTo(w - 130, switchClosed ? cy : cy - 38);
    ctx.stroke();

    ctx.fillStyle = fg;
    ctx.font = '800 26px Inter, sans-serif';
    ctx.fillText(
      `${kind === 'switch' ? 'SWITCH' : 'BUTTON'} · ${switchClosed ? 'ON' : 'OFF'}`,
      w / 2,
      h - 24,
    );
    return;
  }

  if (kind === 'buzzer') {
    ctx.fillStyle = '#f5f3ff';
    ctx.font = '800 34px Inter, sans-serif';
    ctx.fillText('🔊 BUZZER', w / 2, cy - 10);
    ctx.fillStyle = '#c4b5fd';
    ctx.font = '700 24px JetBrains Mono, monospace';
    ctx.fillText('+      PIEZO      −', w / 2, cy + 30);
    return;
  }

  if (kind === 'motor') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(w / 2 - 70, cy, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 38px Inter, sans-serif';
    ctx.fillText('M', w / 2 - 70, cy + 2);
    ctx.font = '800 32px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('DC FAN', w / 2 - 16, cy - 8);
    ctx.fillStyle = muted;
    ctx.font = '700 22px JetBrains Mono, monospace';
    ctx.fillText('+  MOTOR  −', w / 2 - 16, cy + 24);
    return;
  }

  if (kind === 'drive_motor') {
    // Clean light-grey LEGO axle side with crisp Red (+) and Black (−) polarity badges
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.roundRect(36, cy - 30, 62, 60, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px Inter, sans-serif';
    ctx.fillText('+', 67, cy + 2);

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(w - 98, cy - 30, 62, 60, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText('−', w - 67, cy + 2);

    ctx.fillStyle = '#334155';
    ctx.font = '900 28px Inter, sans-serif';
    ctx.fillText('MOTOR AXLE', w / 2, cy + 2);
    return;
  }

  if (kind === 'wheel_axle') {
    ctx.fillStyle = '#64748b';
    ctx.font = '800 26px Inter, sans-serif';
    ctx.fillText('LEGO AXLE', w / 2, cy + 2);
    return;
  }

  if (kind === 'polarity_switch') {
    const mode = opts.driveMode ?? 'stop';
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '900 32px Inter, sans-serif';
    ctx.fillText('H-BRIDGE DRIVE', w / 2, cy - 16);
    ctx.fillStyle = mode === 'fwd' ? '#4ade80' : mode === 'rev' ? '#fde047' : '#cbd5e1';
    ctx.font = '800 28px JetBrains Mono, monospace';
    ctx.fillText(
      mode === 'fwd' ? '▶ FORWARD' : mode === 'rev' ? '◀ REVERSE' : '■ STOPPED',
      w / 2,
      cy + 26,
    );
  }
}

function drawTopIcon(ctx: CanvasRenderingContext2D, w: number, h: number, opts: DecalOptions) {
  const { kind, bodyColor, resistance, voltage, ledColor, switchClosed, energized, burned } = opts;
  const isLightBody = bodyColor === '#f8fafc';

  ctx.fillStyle = bodyColor;
  ctx.fillRect(0, 0, w, h);

  // Subtle top LEGO brick bevel line
  ctx.strokeStyle = isLightBody ? 'rgba(15,23,42,0.10)' : 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  const cy = h / 2;

  if (kind.startsWith('chassis_') || kind.startsWith('baseplate_')) {
    ctx.fillStyle = isLightBody ? 'rgba(15,23,42,0.05)' : 'rgba(255,255,255,0.10)';
    ctx.fillRect(24, cy - 8, w - 48, 16);
    return;
  }

  if (kind.startsWith('wire_')) {
    // Crisp printed conductive copper track along top of the wire brick
    ctx.fillStyle = energized ? '#fef08a' : '#f59e0b';
    ctx.fillRect(26, cy - 16, w - 52, 32);
    ctx.strokeStyle = energized ? '#ffffff' : 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(26, cy - 16, w - 52, 32);
    return;
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (kind === 'battery_9v' || kind === 'battery_3v') {
    ctx.fillStyle = kind === 'battery_9v' ? '#f59e0b' : '#38bdf8';
    ctx.fillRect(18, 18, w * 0.44, h - 36);
    ctx.fillStyle = '#0f172a';
    ctx.font = '900 56px Inter, sans-serif';
    ctx.fillText(`${voltage ?? 9}V`, 18 + (w * 0.44) / 2, cy - 18);
    ctx.font = '800 32px Inter, sans-serif';
    ctx.fillText('⚡ DC', 18 + (w * 0.44) / 2, cy + 36);

    // + and - polarity labels next to studs
    ctx.fillStyle = '#ef4444';
    ctx.font = '900 54px Inter, sans-serif';
    ctx.fillText('+', w * 0.76, h * 0.22);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('−', w * 0.76, h * 0.78);
    return;
  }

  if (kind === 'resistor') {
    const r = resistance ?? 330;
    const bands = getResistorBands(r);

    // Copper trace lines to center
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(36, cy - 8, w - 72, 16);

    // Printed resistor cartridge graphic on top center
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.roundRect(w * 0.27, 22, w * 0.46, h - 44, 18);
    ctx.fill();

    bands.forEach((hex, idx) => {
      ctx.fillStyle = hex;
      ctx.fillRect(w * 0.32 + idx * 46, 26, 24, h - 52);
    });

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 34px JetBrains Mono, monospace';
    ctx.fillText(formatResistance(r), w / 2, h - 20);
    return;
  }

  if (kind === 'led') {
    // Copper line + polarity
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(42, cy - 6, w - 84, 12);

    ctx.fillStyle = '#ef4444';
    ctx.font = '900 50px Inter, sans-serif';
    ctx.fillText('+', w * 0.16, h * 0.28);
    ctx.fillStyle = '#334155';
    ctx.fillText('−', w * 0.84, h * 0.28);

    // Printed halo ring under LED dome
    ctx.strokeStyle = burned ? '#1e293b' : (ledColor ?? '#ef4444');
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(w / 2, cy, 48, 0, Math.PI * 2);
    ctx.stroke();
    return;
  }

  if (kind === 'switch' || kind === 'pushbutton') {
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(40, cy - 7, w - 80, 14);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 32px Inter, sans-serif';
    ctx.fillText(switchClosed ? 'ON' : 'OFF', w / 2, h - 22);
    return;
  }

  if (kind === 'buzzer' || kind === 'motor') {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(40, cy - 7, w - 80, 14);
    ctx.fillStyle = '#fca5a5';
    ctx.font = '900 44px Inter, sans-serif';
    ctx.fillText('+', w * 0.16, h * 0.28);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('−', w * 0.84, h * 0.28);
    return;
  }

  if (kind === 'drive_motor') {
    // Clean grey LEGO 2x3 axle top with bold Red (+) and Black (−) pole rings!
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(w * 0.18, h * 0.26, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px Inter, sans-serif';
    ctx.fillText('+', w * 0.18, h * 0.27);

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(w * 0.82, h * 0.26, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText('−', w * 0.82, h * 0.27);

    ctx.fillStyle = '#475569';
    ctx.font = '900 26px Inter, sans-serif';
    ctx.fillText('MOTOR', w / 2, h * 0.74);
    return;
  }

  if (kind === 'wheel_axle') {
    ctx.fillStyle = 'rgba(15,23,42,0.08)';
    ctx.fillRect(32, cy - 8, w - 64, 16);
    return;
  }

  if (kind === 'polarity_switch') {
    const mode = opts.driveMode ?? 'stop';
    ctx.fillStyle = '#f87171';
    ctx.font = '900 42px Inter, sans-serif';
    ctx.fillText('+', w * 0.22, h * 0.22);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('−', w * 0.22, h * 0.78);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 30px Inter, sans-serif';
    ctx.fillText('IN', w * 0.22, cy);
    ctx.fillText('OUT', w * 0.78, cy);

    ctx.fillStyle = mode === 'fwd' ? '#4ade80' : mode === 'rev' ? '#fde047' : '#e2e8f0';
    ctx.font = '900 32px Inter, sans-serif';
    ctx.fillText(mode === 'fwd' ? 'FWD ▶' : mode === 'rev' ? '◀ REV' : 'STOP', w / 2, h - 28);
  }
}

export function getBrickDecals(opts: DecalOptions): BrickDecalSet {
  const key = JSON.stringify([
    opts.kind,
    opts.bodyColor,
    opts.resistance ?? '',
    opts.voltage ?? '',
    opts.ledColor ?? '',
    opts.switchClosed ?? '',
    opts.driveMode ?? '',
    opts.energized ? 1 : 0,
    opts.burned ? 1 : 0,
  ]);

  const cached = textureCache.get(key);
  if (cached) return cached;

  const isWide =
    !opts.kind.startsWith('battery_') &&
    opts.kind !== 'polarity_switch' &&
    opts.kind !== 'chassis_2x3' &&
    opts.kind !== 'wire_1x1';
  const isSquare2x3 =
    opts.kind === 'battery_9v' ||
    opts.kind === 'polarity_switch' ||
    opts.kind === 'chassis_2x3';
  const isAxle2x3 = opts.kind === 'drive_motor' || opts.kind === 'wheel_axle';
  const [topC, topCtx] = createCanvas(
    isWide ? 512 : 384,
    isSquare2x3 ? 512 : isAxle2x3 ? 340 : 200,
  );
  const [sideC, sideCtx] = createCanvas(512, 180);

  drawTopIcon(topCtx, topC.width, topC.height, opts);
  drawSideIcon(sideCtx, sideC.width, sideC.height, opts);

  const set: BrickDecalSet = {
    top: finalizeTexture(topC),
    side: finalizeTexture(sideC),
  };
  textureCache.set(key, set);
  return set;
}

export function getEffectiveBrickColor(kind: BrickKind, customColor?: string): string {
  return customColor ?? BRICK_MAP[kind].bodyColor;
}
