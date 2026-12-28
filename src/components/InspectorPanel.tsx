import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CopyPlus,
  Lock,
  RotateCw,
  ToggleLeft,
  ToggleRight,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { BRICK_WIRE_COLORS, LED_COLORS } from '../types/circuit';
import { BRICK_MAP, RESISTOR_PRESETS, formatResistance } from '../engine/catalog';
import { hasBrickStackedAbove } from '../engine/geometry';
import { useWorkbenchStore } from '../store/useWorkbenchStore';

export function InspectorPanel() {
  const {
    bricks,
    selectedBrickId,
    isSimulating,
    simResult,
    updateBrickProps,
    toggleSwitch,
    setDriveMode,
    rotateSelectedBrick,
    nudgeSelectedLayer,
    duplicateSelectedBrick,
    deleteSelected,
    selectBrick,
  } = useWorkbenchStore();

  const selectedBrick = bricks.find((b) => b.id === selectedBrickId) ?? null;
  const selectedDef = selectedBrick ? BRICK_MAP[selectedBrick.kind] : null;
  const selectedTel = selectedBrick ? simResult.bricks[selectedBrick.id] : null;
  const isPinned = selectedBrick ? hasBrickStackedAbove(selectedBrick, bricks) : false;
  const hasWarning = isSimulating && simResult.activeWarnings.length > 0;

  return (
    <div className="pointer-events-none absolute bottom-4 left-4 z-10 flex w-[336px] flex-col gap-2.5">
      {/* Safety Alert Banner */}
      {hasWarning && (
        <div className="pointer-events-auto rounded-2xl border border-red-400/50 bg-red-600 p-3.5 text-white shadow-lg">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-200" />
            <div className="text-xs leading-relaxed">
              <div className="font-bold tracking-tight">Safety Alert</div>
              <div className="mt-0.5 text-red-50">{simResult.activeWarnings[0]}</div>
            </div>
          </div>
        </div>
      )}

      {/* Selected Component Inspector Card */}
      {selectedBrick && selectedDef && (
        <div className="pointer-events-auto overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_8px_30px_rgba(15,23,42,0.08)]">
          {/* Header: Clean Title + Close button only */}
          <div className="flex items-start justify-between gap-3 px-4 pb-2.5 pt-3.5">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center rounded-md bg-slate-900 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-white">
                  {selectedBrick.label}
                </span>
                <h3 className="truncate text-sm font-bold text-slate-900">
                  {selectedDef.name}
                </h3>
              </div>
              <p className="mt-1 text-xs font-medium tabular-nums text-slate-500">
                Stud ({selectedBrick.gx}, {selectedBrick.gz}) · Layer {selectedBrick.layer + 1} · {selectedBrick.rotation * 90}°
              </p>
            </div>
            <button
              onClick={() => selectBrick(null)}
              title="Close Inspector"
              className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Locked-by-stack status pill (single clean line) */}
          {isPinned && (
            <div className="mx-4 mb-2.5 flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800">
              <Lock className="h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>Pinned underneath another brick (inspect only)</span>
            </div>
          )}

          {/* Dedicated Action Toolbar Row (no crowding!) */}
          <div className="grid grid-cols-5 gap-1 border-y border-slate-100 bg-slate-50/70 px-3 py-1.5">
            <button
              onClick={() => nudgeSelectedLayer(1)}
              title="Move Layer Up"
              className="flex flex-col items-center justify-center rounded-lg py-1 text-[10px] font-semibold text-slate-600 transition-colors hover:bg-white hover:text-slate-900 hover:shadow-xs"
            >
              <ArrowUp className="h-3.5 w-3.5" />
              <span className="mt-0.5">Up</span>
            </button>
            <button
              onClick={() => nudgeSelectedLayer(-1)}
              title="Move Layer Down"
              className="flex flex-col items-center justify-center rounded-lg py-1 text-[10px] font-semibold text-slate-600 transition-colors hover:bg-white hover:text-slate-900 hover:shadow-xs"
            >
              <ArrowDown className="h-3.5 w-3.5" />
              <span className="mt-0.5">Down</span>
            </button>
            <button
              onClick={duplicateSelectedBrick}
              title="Duplicate (Ctrl+D)"
              className="flex flex-col items-center justify-center rounded-lg py-1 text-[10px] font-semibold text-slate-600 transition-colors hover:bg-white hover:text-blue-600 hover:shadow-xs"
            >
              <CopyPlus className="h-3.5 w-3.5" />
              <span className="mt-0.5">Copy</span>
            </button>
            <button
              onClick={rotateSelectedBrick}
              title="Rotate 90° (R)"
              className="flex flex-col items-center justify-center rounded-lg py-1 text-[10px] font-semibold text-slate-600 transition-colors hover:bg-white hover:text-slate-900 hover:shadow-xs"
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span className="mt-0.5">Rotate</span>
            </button>
            <button
              onClick={deleteSelected}
              title="Delete (Del)"
              className="flex flex-col items-center justify-center rounded-lg py-1 text-[10px] font-semibold text-slate-600 transition-colors hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="mt-0.5">Delete</span>
            </button>
          </div>

          {/* Controls & Live Telemetry Body */}
          <div className="space-y-3 p-4">
            {/* Wire Brick, Baseplate & Structural Chassis Color Picker */}
            {(selectedDef.isWire ||
              selectedBrick.kind.startsWith('chassis_') ||
              selectedBrick.kind.startsWith('baseplate_')) && (
              <div>
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Brick Color
                </div>
                <div className="flex items-center gap-2">
                  {BRICK_WIRE_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      onClick={() => updateBrickProps(selectedBrick.id, { color: c.hex })}
                      title={c.name}
                      className={`h-6 w-6 rounded-md transition-transform ${
                        (selectedBrick.color ?? selectedDef.bodyColor) === c.hex
                          ? 'scale-110 ring-2 ring-slate-900 ring-offset-2'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Resistor Ω Selector (balanced 4-column grid, zero orphan button!) */}
            {selectedBrick.kind === 'resistor' && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Resistance
                  </span>
                  <span className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-bold tabular-nums text-amber-800 border border-amber-200">
                    {formatResistance(selectedBrick.resistance ?? 330)}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {RESISTOR_PRESETS.map((r) => {
                    const active = (selectedBrick.resistance ?? 330) === r;
                    return (
                      <button
                        key={r}
                        onClick={() => updateBrickProps(selectedBrick.id, { resistance: r })}
                        className={`rounded-lg py-1.5 text-xs font-semibold tabular-nums transition-all border ${
                          active
                            ? 'border-amber-500 bg-amber-500 text-white shadow-xs'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        {formatResistance(r)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* LED Color Picker */}
            {selectedBrick.kind === 'led' && (
              <div>
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  LED Lamp Color
                </div>
                <div className="flex items-center gap-2">
                  {LED_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      onClick={() => updateBrickProps(selectedBrick.id, { ledColor: c.hex })}
                      title={c.name}
                      className={`h-6 w-6 rounded-full transition-transform ${
                        selectedBrick.ledColor === c.hex
                          ? 'scale-110 ring-2 ring-slate-900 ring-offset-2'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Switch / Pushbutton Toggle */}
            {(selectedBrick.kind === 'switch' || selectedBrick.kind === 'pushbutton') && (
              <button
                onClick={() => toggleSwitch(selectedBrick.id)}
                className={`flex w-full items-center justify-center gap-2 rounded-xl py-2 text-xs font-bold transition-colors ${
                  selectedBrick.switchClosed
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                }`}
              >
                {selectedBrick.switchClosed ? (
                  <>
                    <ToggleRight className="h-4 w-4" /> Closed (ON)
                  </>
                ) : (
                  <>
                    <ToggleLeft className="h-4 w-4" /> Open (OFF)
                  </>
                )}
              </button>
            )}

            {/* H-Bridge 3-Position Forward / Stop / Reverse Control */}
            {selectedBrick.kind === 'polarity_switch' && (
              <div className="grid grid-cols-3 gap-1.5">
                {(['rev', 'stop', 'fwd'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setDriveMode(selectedBrick.id, m)}
                    className={`rounded-xl py-2 text-xs font-bold transition-colors ${
                      (selectedBrick.driveMode ?? 'stop') === m
                        ? m === 'fwd'
                          ? 'bg-emerald-600 text-white'
                          : m === 'rev'
                            ? 'bg-amber-500 text-white'
                            : 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {m === 'rev' ? '◀ REV' : m === 'fwd' ? 'FWD ▶' : '■ STOP'}
                  </button>
                ))}
              </div>
            )}

            {/* Crisp Live Component Telemetry Tiles */}
            {isSimulating && selectedTel && (
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-slate-100 bg-slate-50 px-2.5 py-2 text-center">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Voltage
                  </div>
                  <div className="mt-0.5 text-sm font-bold tabular-nums text-slate-900">
                    {Math.abs(selectedTel.voltageDrop).toFixed(2)}V
                  </div>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50 px-2.5 py-2 text-center">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Current
                  </div>
                  <div
                    className={`mt-0.5 text-sm font-bold tabular-nums ${
                      selectedTel.status === 'burned' ? 'text-red-600' : 'text-emerald-600'
                    }`}
                  >
                    {Math.abs(selectedTel.currentMa).toFixed(1)}mA
                  </div>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50 px-2.5 py-2 text-center">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Power
                  </div>
                  <div className="mt-0.5 text-sm font-bold tabular-nums text-slate-900">
                    {selectedTel.powerMw.toFixed(0)}mW
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Clean Global Ohm's Law Telemetry Pill */}
      <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-[0_4px_20px_rgba(15,23,42,0.06)]">
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
            isSimulating && simResult.totalCurrentMa > 0.25
              ? 'bg-emerald-100 text-emerald-700'
              : 'bg-slate-100 text-slate-400'
          }`}
        >
          <Zap className="h-4 w-4" fill="currentColor" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-bold tabular-nums text-slate-900">
            <span>{simResult.supplyVoltage.toFixed(1)}V</span>
            <span className="text-slate-300">·</span>
            <span className={simResult.hasShortCircuit ? 'text-red-600' : 'text-emerald-600'}>
              {isSimulating ? `${simResult.totalCurrentMa.toFixed(1)} mA` : 'Paused'}
            </span>
            <span className="text-slate-300">·</span>
            <span>{isSimulating ? `${simResult.totalPowerMw.toFixed(0)} mW` : '0 mW'}</span>
          </div>
          <div className="mt-0.5 truncate text-[11px] font-medium tabular-nums text-slate-500">
            {simResult.ohmsLawSummary}
          </div>
        </div>
      </div>
    </div>
  );
}
