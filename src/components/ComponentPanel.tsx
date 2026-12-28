import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  GraduationCap,
  Puzzle,
  Search,
  Trash,
} from 'lucide-react';
import type { BrickCategory, BrickKind } from '../types/circuit';
import { BRICK_CATALOG } from '../engine/catalog';
import { CHALLENGES } from '../engine/challenges';
import { useWorkbenchStore } from '../store/useWorkbenchStore';

/** Crisp LEGO-brick thumbnail showing authentic printed icon & studs */
function BrickThumbnail({
  kind,
  color,
  accent,
}: {
  kind: BrickKind;
  color: string;
  accent: string;
}) {
  const isWire = kind.startsWith('wire_');
  const isChassis = kind.startsWith('chassis_');
  const isBaseplate = kind.startsWith('baseplate_');

  if (isBaseplate) {
    const cols = kind === 'baseplate_10x6' ? 6 : 4;
    const rows = 3;
    return (
      <svg viewBox="0 0 64 48" className="h-11 w-14 drop-shadow-sm">
        <rect x="6" y="10" width="52" height="28" rx="3" fill={color} stroke="#47556933" strokeWidth="1.5" />
        {Array.from({ length: cols * rows }).map((_, i) => {
          const cx = 12 + ((i % cols) + 0.5) * (40 / cols);
          const cy = 14 + (Math.floor(i / cols) + 0.5) * (20 / rows);
          return <circle key={i} cx={cx} cy={cy} r={2.2} fill="#e2e8f0" stroke="#47556933" strokeWidth="0.6" />;
        })}
      </svg>
    );
  }

  if (kind === 'wire_corner') {
    return (
      <svg viewBox="0 0 64 48" className="h-11 w-14 drop-shadow-sm">
        <path d="M14 14 H48 V26 H28 V40 H14 Z" rx="3" fill={color} stroke="#0f172a25" />
        <path d="M21 20 H41 M21 20 V34" stroke="#fbbf24" strokeWidth="4" strokeLinecap="round" />
        <circle cx="21" cy="20" r="3.5" fill="#fde047" />
        <circle cx="41" cy="20" r="3.5" fill="#fde047" />
        <circle cx="21" cy="34" r="3.5" fill="#fde047" />
      </svg>
    );
  }

  if (kind === 'wire_t') {
    return (
      <svg viewBox="0 0 64 48" className="h-11 w-14 drop-shadow-sm">
        <path d="M8 14 H56 V26 H39 V40 H25 V26 H8 Z" fill={color} stroke="#0f172a25" />
        <path d="M15 20 H49 M32 20 V34" stroke="#fbbf24" strokeWidth="4" strokeLinecap="round" />
        <circle cx="15" cy="20" r="3" fill="#fde047" />
        <circle cx="32" cy="20" r="3" fill="#fde047" />
        <circle cx="49" cy="20" r="3" fill="#fde047" />
        <circle cx="32" cy="34" r="3" fill="#fde047" />
      </svg>
    );
  }

  if (kind === 'wire_1x1') {
    return (
      <svg viewBox="0 0 64 48" className="h-11 w-14 drop-shadow-sm">
        <ellipse cx="32" cy="14" rx="8" ry="3.5" fill={color} />
        <rect x="20" y="16" width="24" height="22" rx="3" fill={color} />
        <ellipse cx="32" cy="13.5" rx="5" ry="2.2" fill="#fbbf24" />
        <text x="32" y="31" textAnchor="middle" fontSize="10" fontWeight="800" fill="#fef08a">
          1×1
        </text>
      </svg>
    );
  }

  const studCount =
    kind === 'wire_1x2' || kind === 'chassis_1x2'
      ? 2
      : kind === 'wire_1x4' || kind === 'chassis_1x4'
        ? 4
        : kind === 'wire_1x5'
          ? 5
          : 3;

  return (
    <svg viewBox="0 0 64 48" className="h-11 w-14 drop-shadow-sm">
      {/* Authentic LEGO studs row */}
      {Array.from({ length: studCount }).map((_, i) => {
        const cx = 12 + ((i + 0.5) / studCount) * 40;
        const showGold =
          isWire || (!isChassis && kind !== 'wheel_axle' && (i === 0 || i === studCount - 1));
        return (
          <g key={i}>
            <ellipse cx={cx} cy="14" rx="4.2" ry="2.2" fill={color} stroke="#0f172a22" />
            {showGold && <ellipse cx={cx} cy="13.5" rx="2.6" ry="1.3" fill="#fbbf24" />}
          </g>
        );
      })}
      {/* Brick Body */}
      <rect x="8" y="16" width="48" height="22" rx="3" fill={color} stroke="#0f172a24" />

      {/* Printed side icon matching the real 3D printed decal */}
      {isWire && (
        <>
          <rect x="13" y="24" width="38" height="6" rx="2" fill="#fbbf24" />
          <circle cx="17" cy="27" r="3" fill="#fef08a" />
          <circle cx="47" cy="27" r="3" fill="#fef08a" />
        </>
      )}
      {kind === 'resistor' && (
        <>
          <rect x="14" y="21" width="36" height="12" rx="3" fill="#fffbeb" />
          <rect x="21" y="22" width="3.5" height="10" fill="#ea580c" />
          <rect x="27" y="22" width="3.5" height="10" fill="#ea580c" />
          <rect x="33" y="22" width="3.5" height="10" fill="#78350f" />
          <rect x="39" y="22" width="3" height="10" fill="#d4af37" />
        </>
      )}
      {kind === 'led' && (
        <>
          <text x="15" y="30" fontSize="10" fontWeight="900" fill="#ef4444">+</text>
          <polygon points="27,21 37,27 27,33" fill={accent} />
          <line x1="38" y1="21" x2="38" y2="33" stroke="#0f172a" strokeWidth="2.2" />
          <text x="45" y="30" fontSize="10" fontWeight="900" fill="#334155">−</text>
        </>
      )}
      {(kind === 'battery_9v' || kind === 'battery_3v') && (
        <>
          <rect x="10" y="18" width="18" height="18" rx="2" fill={accent} />
          <text x="19" y="30" textAnchor="middle" fontSize="9.5" fontWeight="900" fill="#0f172a">
            {kind === 'battery_9v' ? '9V' : '3V'}
          </text>
          <text x="41" y="30" textAnchor="middle" fontSize="9" fontWeight="800" fill="#ffffff">
            + −
          </text>
        </>
      )}
      {(kind === 'switch' || kind === 'pushbutton') && (
        <>
          <line x1="15" y1="27" x2="25" y2="27" stroke="#ffffff" strokeWidth="2.2" />
          <line x1="25" y1="27" x2="38" y2="21" stroke="#4ade80" strokeWidth="2.6" strokeLinecap="round" />
          <line x1="39" y1="27" x2="49" y2="27" stroke="#ffffff" strokeWidth="2.2" />
        </>
      )}
      {kind === 'buzzer' && (
        <text x="32" y="30" textAnchor="middle" fontSize="9" fontWeight="800" fill="#f5f3ff">
          BUZZER
        </text>
      )}
      {kind === 'motor' && (
        <>
          <circle cx="32" cy="27" r="7.5" fill="none" stroke="#ffffff" strokeWidth="2" />
          <text x="32" y="30.5" textAnchor="middle" fontSize="9" fontWeight="900" fill="#ffffff">
            M
          </text>
        </>
      )}
      {(kind === 'drive_motor' || kind === 'wheel_axle') && (
        <>
          {/* Iconic fat black off-road LEGO tires + light-grey 6-spoke hubs */}
          <rect x="1" y="13" width="11" height="27" rx="3.5" fill="#18181b" />
          <rect x="52" y="13" width="11" height="27" rx="3.5" fill="#18181b" />
          <circle cx="6.5" cy="26.5" r="3.4" fill="#cbd5e1" />
          <circle cx="57.5" cy="26.5" r="3.4" fill="#cbd5e1" />
          {kind === 'drive_motor' ? (
            <>
              <circle cx="21" cy="27" r="5" fill="#dc2626" />
              <text x="21" y="30" textAnchor="middle" fontSize="9" fontWeight="900" fill="#ffffff">+</text>
              <circle cx="43" cy="27" r="5" fill="#0f172a" />
              <text x="43" y="30" textAnchor="middle" fontSize="9" fontWeight="900" fill="#ffffff">−</text>
            </>
          ) : (
            <text x="32" y="30" textAnchor="middle" fontSize="8" fontWeight="800" fill="#475569">
              2×3 AXLE
            </text>
          )}
        </>
      )}
      {kind === 'polarity_switch' && (
        <text x="32" y="30" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="#e0f2fe">
          ◀ F/R ▶
        </text>
      )}
    </svg>
  );
}

export function ComponentPanel() {
  const {
    rightPanelOpen,
    setRightPanelOpen,
    addBrick,
    clearBoard,
    activeChallengeId,
    loadChallenge,
    bricks,
    simResult,
    activeBrickColor,
    setCatalogDragKind,
  } = useWorkbenchStore();

  const [tab, setTab] = useState<'parts' | 'challenges'>('parts');
  const [category, setCategory] = useState<'All' | BrickCategory>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    return BRICK_CATALOG.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        item.name.toLowerCase().includes(q) ||
        item.shortName.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  if (!rightPanelOpen) {
    return (
      <button
        onClick={() => setRightPanelOpen(true)}
        title="Open LEGO Brick Drawer"
        className="absolute right-0 top-1/2 z-20 -translate-y-1/2 rounded-l-xl border border-r-0 border-slate-200 bg-white px-1.5 py-5 text-slate-600 shadow-md hover:bg-slate-50"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
    );
  }

  return (
    <aside className="relative z-20 flex h-full w-72 shrink-0 flex-col border-l border-slate-200 bg-white shadow-[-2px_0_12px_rgba(15,23,42,0.03)]">
      <button
        onClick={() => setRightPanelOpen(false)}
        title="Collapse Panel"
        className="absolute -left-5 top-1/2 z-30 -translate-y-1/2 rounded-l-lg border border-r-0 border-slate-200 bg-white px-0.5 py-4 text-slate-500 shadow-sm hover:bg-slate-50"
      >
        <ChevronRight className="h-3.5 w-3.5" />
      </button>

      {/* Tabs: LEGO Bricks | Missions */}
      <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50 p-1">
        <button
          onClick={() => setTab('parts')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
            tab === 'parts'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <Puzzle className="h-3.5 w-3.5" />
          LEGO Bricks
        </button>
        <button
          onClick={() => setTab('challenges')}
          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
            tab === 'challenges'
              ? 'bg-white text-blue-700 shadow-sm'
              : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          <GraduationCap className="h-3.5 w-3.5" />
          Missions
        </button>
      </div>

      {tab === 'parts' ? (
        <>
          <div className="space-y-2 border-b border-slate-100 p-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as 'All' | BrickCategory)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="All">All LEGO Bricks</option>
              <option value="Wires">Wire Bricks (Conductive)</option>
              <option value="Power">Power Bricks</option>
              <option value="Basic">Resistors</option>
              <option value="Loads">Loads (LED / Motor / Car)</option>
              <option value="Control">Control (Switch / Fwd-Rev)</option>
              <option value="Chassis">Baseplates &amp; Chassis</option>
            </select>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search bricks..."
                className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-2.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="vb-scroll flex-1 overflow-y-auto p-2.5">
            <div className="grid grid-cols-2 gap-2">
              {filtered.map((item) => (
                <button
                  key={item.kind}
                  onPointerDown={(e) => {
                    if (e.button !== 0) return;
                    // Pure pointer drag: NO ugly browser HTML drag card, and keyboard R / ↑ / ↓ work 100% live!
                    setCatalogDragKind(item.kind);
                  }}
                  onClick={(e) => {
                    // Quick click without dragging drops at a clean open spot; real drag is handled on pointerup in Viewport3D
                    if (e.detail === 0) addBrick(item.kind);
                  }}
                  title={`${item.description} — Drag onto 3D canvas (press R to rotate while dragging!)`}
                  className="group flex flex-col items-center rounded-xl border border-slate-200/90 bg-slate-50/70 p-2 text-center transition-all hover:border-blue-400 hover:bg-blue-50/40 hover:shadow-sm active:scale-[0.98] cursor-grab active:cursor-grabbing select-none"
                >
                  <BrickThumbnail
                    kind={item.kind}
                    color={item.isWire ? activeBrickColor : item.bodyColor}
                    accent={item.accentColor}
                  />
                  <span className="mt-1 text-[11px] font-semibold text-slate-700 group-hover:text-blue-700">
                    {item.shortName}
                  </span>
                  <span className="text-[10px] font-medium text-slate-400">
                    ${item.unitPriceUsd.toFixed(2)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50/80 px-3 py-2">
            <span className="text-[10px] font-medium text-slate-500">
              Stack Wire Bricks on gold studs
            </span>
            <button
              onClick={clearBoard}
              className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-red-50 hover:text-red-600"
            >
              <Trash className="h-3 w-3" />
              Clear
            </button>
          </div>
        </>
      ) : (
        <div className="vb-scroll flex-1 space-y-2.5 overflow-y-auto p-3">
          <p className="text-[11px] leading-relaxed text-slate-500">
            Zero loose wires — stack conductive LEGO bricks onto gold studs to complete each mission.
          </p>

          {CHALLENGES.map((ch) => {
            const isActive = activeChallengeId === ch.id;
            const check = isActive ? ch.evaluate(bricks, simResult) : null;

            return (
              <div
                key={ch.id}
                className={`rounded-xl border p-3 transition-all ${
                  isActive
                    ? 'border-blue-400 bg-blue-50/40 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                    {ch.number}
                  </span>
                  <span className="text-xs font-bold text-slate-800">{ch.title}</span>
                </div>
                <div className="mt-1 text-[10px] font-semibold text-blue-600">
                  {ch.concept} · {ch.difficulty}
                </div>

                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600">{ch.goal}</p>

                {check && (
                  <div className="mt-2.5 space-y-1 rounded-lg border border-slate-200/80 bg-white p-2">
                    {check.checklist.map((item) => (
                      <div key={item.label} className="flex items-center gap-1.5 text-[11px]">
                        {item.done ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        ) : (
                          <Circle className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                        )}
                        <span className={item.done ? 'font-medium text-emerald-700' : 'text-slate-500'}>
                          {item.label}
                        </span>
                      </div>
                    ))}
                    <div
                      className={`mt-1.5 rounded px-2 py-1 text-[10px] font-semibold ${
                        check.passed
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {check.feedback}
                    </div>
                  </div>
                )}

                {!isActive && (
                  <button
                    onClick={() => loadChallenge(ch.id)}
                    className="mt-2.5 w-full rounded-lg bg-slate-900 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-600"
                  >
                    Load Mission on Board
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
}
