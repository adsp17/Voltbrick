import { BRICK_MAP, formatResistance } from '../engine/catalog';
import { getEffectiveBrickColor } from '../engine/brickTextures';
import { getWorldCells } from '../engine/geometry';
import { useWorkbenchStore } from '../store/useWorkbenchStore';

export function SchematicView() {
  const { bricks, simResult, isSimulating } = useWorkbenchStore();

  const CELL = 50;
  const OFFSET_X = 70;
  const OFFSET_Y = 60;

  const cellCenter = (gx: number, gz: number) => ({
    sx: OFFSET_X + gx * CELL + CELL / 2,
    sy: OFFSET_Y + gz * CELL + CELL / 2,
  });

  const sortedBricks = [...bricks].sort((a, b) => a.layer - b.layer);

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#fafcff]">
      <div className="absolute left-4 top-4 rounded-xl border border-slate-200 bg-white/95 px-3 py-1.5 shadow-sm">
        <div className="text-xs font-bold text-slate-800">Auto-Generated Stacked Blueprint</div>
        <div className="text-[11px] text-slate-500">
          Live layer-by-layer schematic synced from your 3D LEGO bricks
        </div>
      </div>

      <svg
        viewBox="0 0 1240 820"
        className="h-full w-full max-w-5xl"
        style={{
          backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
          backgroundSize: '26px 26px',
        }}
      >
        {/* Draw each brick sorted by layer (Layer 0 -> Layer 1 -> Layer 2...) */}
        {sortedBricks.map((brick) => {
          const def = BRICK_MAP[brick.kind];
          const cells = getWorldCells(brick);
          const tel = simResult.bricks[brick.id];
          const isLit = isSimulating && (tel?.intensity ?? 0) > 0;
          const isBurned = isSimulating && tel?.status === 'burned';
          const color = getEffectiveBrickColor(brick.kind, brick.color);

          const minX = Math.min(...cells.map((c) => c.gx));
          const maxX = Math.max(...cells.map((c) => c.gx));
          const minZ = Math.min(...cells.map((c) => c.gz));
          const maxZ = Math.max(...cells.map((c) => c.gz));
          const cx = OFFSET_X + ((minX + maxX + 1) / 2) * CELL;
          const cy = OFFSET_Y + ((minZ + maxZ + 1) / 2) * CELL;

          if (def.isWire) {
            // Render Conductive Wire Brick as translucent colored bus trace connecting its stud centers
            const pts = cells.map((c) => cellCenter(c.gx, c.gz));
            return (
              <g key={brick.id} opacity={0.9}>
                {pts.length >= 2 &&
                  pts.slice(1).map((p, idx) => (
                    <line
                      key={idx}
                      x1={pts[idx].sx}
                      y1={pts[idx].sy}
                      x2={p.sx}
                      y2={p.sy}
                      stroke={color}
                      strokeWidth={14}
                      strokeLinecap="round"
                      opacity={0.35}
                    />
                  ))}
                {pts.length >= 2 &&
                  pts.slice(1).map((p, idx) => (
                    <line
                      key={`inner-${idx}`}
                      x1={pts[idx].sx}
                      y1={pts[idx].sy}
                      x2={p.sx}
                      y2={p.sy}
                      stroke={isLit ? '#f59e0b' : color}
                      strokeWidth={4}
                      strokeLinecap="round"
                      strokeDasharray={isLit ? '8 6' : undefined}
                    />
                  ))}
                {pts.map((p, idx) => (
                  <circle
                    key={`s-${idx}`}
                    cx={p.sx}
                    cy={p.sy}
                    r={6}
                    fill={isLit ? '#fde047' : '#ffffff'}
                    stroke={color}
                    strokeWidth={2.5}
                  />
                ))}
              </g>
            );
          }

          // Component Brick Footprint + Engineering Symbol
          const rx = OFFSET_X + minX * CELL + 4;
          const ry = OFFSET_Y + minZ * CELL + 4;
          const rw = (maxX - minX + 1) * CELL - 8;
          const rh = (maxZ - minZ + 1) * CELL - 8;

          return (
            <g key={brick.id}>
              <rect
                x={rx}
                y={ry}
                width={rw}
                height={rh}
                rx={10}
                fill="#ffffff"
                stroke={isBurned ? '#dc2626' : '#0f172a'}
                strokeWidth={2.2}
              />

              {/* Stud terminals */}
              {cells
                .filter((c) => c.terminalId)
                .map((c, idx) => {
                  const pt = cellCenter(c.gx, c.gz);
                  return (
                    <circle
                      key={idx}
                      cx={pt.sx}
                      cy={pt.sy}
                      r={7}
                      fill={
                        c.role === 'pos'
                          ? '#ef4444'
                          : c.role === 'neg'
                            ? '#1e293b'
                            : '#f59e0b'
                      }
                      stroke="#ffffff"
                      strokeWidth={2}
                    />
                  );
                })}

              {/* Center label & telemetry */}
              <text
                x={cx}
                y={cy - 4}
                textAnchor="middle"
                fontSize={12}
                fontWeight={800}
                fill={isBurned ? '#dc2626' : '#0f172a'}
              >
                {brick.label} · {def.shortName}
                {brick.kind === 'resistor' ? ` ${formatResistance(brick.resistance ?? 330)}` : ''}
              </text>

              {isSimulating && tel && (
                <text
                  x={cx}
                  y={cy + 13}
                  textAnchor="middle"
                  fontSize={10}
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight={700}
                  fill={isBurned ? '#dc2626' : isLit ? '#059669' : '#64748b'}
                >
                  {isBurned
                    ? 'BURNED (>35mA)'
                    : `${Math.abs(tel.currentMa).toFixed(1)}mA · ${Math.abs(tel.voltageDrop).toFixed(1)}V`}
                </text>
              )}
            </g>
          );
        })}

        {/* Vertical Stacked Contact Via Markers */}
        {simResult.contacts.map((c, idx) => {
          const pt = cellCenter(c.gx, c.gz);
          return (
            <circle
              key={`contact-${idx}`}
              cx={pt.sx}
              cy={pt.sy}
              r={4}
              fill={isSimulating && c.energized ? '#facc15' : '#0ea5e9'}
              stroke="#0f172a"
              strokeWidth={1.2}
            />
          );
        })}
      </svg>
    </div>
  );
}
