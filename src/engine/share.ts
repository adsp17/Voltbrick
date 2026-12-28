import type { BrickInstance } from '../types/circuit';

interface SharePayload {
  v: 2;
  t: string;
  b: BrickInstance[];
}

export function encodeCircuitToHash(title: string, bricks: BrickInstance[]): string {
  const payload: SharePayload = { v: 2, t: title, b: bricks };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `#vb=${b64}`;
}

export function decodeCircuitFromHash(hash: string): {
  title: string;
  bricks: BrickInstance[];
} | null {
  try {
    if (!hash || !hash.startsWith('#vb=')) return null;
    const raw = hash.slice(4).replace(/-/g, '+').replace(/_/g, '/');
    const padded = raw + '='.repeat((4 - (raw.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as SharePayload;
    if (parsed.v !== 2 || !Array.isArray(parsed.b)) return null;
    return {
      title: typeof parsed.t === 'string' && parsed.t.trim() ? parsed.t : 'Shared VoltBrick Build',
      bricks: parsed.b,
    };
  } catch {
    return null;
  }
}
