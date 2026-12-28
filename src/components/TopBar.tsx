import {
  ClipboardPaste,
  Copy,
  Cpu,
  Layers,
  ListChecks,
  Play,
  Redo2,
  RotateCw,
  Share2,
  Square,
  Tag,
  Trash2,
  Undo2,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { BRICK_WIRE_COLORS, type ViewMode } from '../types/circuit';
import { useWorkbenchStore } from '../store/useWorkbenchStore';

export function TopBar() {
  const {
    projectTitle,
    setProjectTitle,
    viewMode,
    setViewMode,
    selectedBrickId,
    clipboardBrick,
    rotateSelectedBrick,
    deleteSelected,
    copySelectedBrick,
    pasteBrick,
    undo,
    redo,
    historyPast,
    historyFuture,
    showLabels,
    toggleLabels,
    soundEnabled,
    toggleSound,
    activeBrickColor,
    setActiveBrickColor,
    isSimulating,
    toggleSimulation,
    setShareModalOpen,
  } = useWorkbenchStore();

  const viewTabs: { id: ViewMode; label: string; icon: React.ReactNode }[] = [
    { id: 'builder', label: '3D Builder', icon: <Cpu className="h-3.5 w-3.5" /> },
    { id: 'schematic', label: 'Schematic', icon: <Layers className="h-3.5 w-3.5" /> },
    { id: 'components', label: 'Components', icon: <ListChecks className="h-3.5 w-3.5" /> },
  ];

  return (
    <header className="z-30 flex h-14 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      {/* Left: Brand + Editable Title */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 rounded-lg bg-slate-900 px-2.5 py-1.5 text-white shadow-sm">
          <Zap className="h-4 w-4 text-amber-400" fill="currentColor" />
          <span className="text-sm font-extrabold tracking-tight">VoltBrick</span>
        </div>

        <input
          value={projectTitle}
          onChange={(e) => setProjectTitle(e.target.value)}
          aria-label="Project title"
          className="w-44 rounded-md border border-transparent px-2 py-1 text-sm font-semibold text-slate-800 hover:border-slate-200 focus:border-blue-500 focus:bg-blue-50/30 focus:outline-none sm:w-56"
        />

        <div className="hidden h-6 w-px bg-slate-200 md:block" />

        {/* Tinkercad-style Action Toolbar */}
        <div className="hidden items-center gap-1 md:flex">
          <button
            onClick={copySelectedBrick}
            disabled={!selectedBrickId}
            title="Copy selected brick (Ctrl+C)"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Copy className="h-4 w-4" />
          </button>
          <button
            onClick={pasteBrick}
            disabled={!clipboardBrick}
            title="Paste brick (Ctrl+V)"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ClipboardPaste className="h-4 w-4" />
          </button>
          <button
            onClick={rotateSelectedBrick}
            disabled={!selectedBrickId}
            title="Rotate selected brick 90° (R)"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <RotateCw className="h-4 w-4" />
          </button>
          <button
            onClick={deleteSelected}
            disabled={!selectedBrickId}
            title="Delete selected brick (Delete)"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Trash2 className="h-4 w-4" />
          </button>

          <div className="mx-1 h-5 w-px bg-slate-200" />

          <button
            onClick={undo}
            disabled={historyPast.length === 0}
            title="Undo (Ctrl+Z)"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            onClick={redo}
            disabled={historyFuture.length === 0}
            title="Redo (Ctrl+Y)"
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          <div className="mx-1 h-5 w-px bg-slate-200" />

          <button
            onClick={toggleLabels}
            title="Toggle floating telemetry tags"
            className={`rounded-lg p-1.5 transition-colors ${
              showLabels
                ? 'bg-blue-50 text-blue-600'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Tag className="h-4 w-4" />
          </button>

          <button
            onClick={toggleSound}
            title={soundEnabled ? 'Mute tactile LEGO sound effects' : 'Enable tactile LEGO sound effects'}
            className={`rounded-lg p-1.5 transition-colors ${
              soundEnabled
                ? 'bg-blue-50 text-blue-600'
                : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600'
            }`}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          {/* Wire-Brick Color Selector */}
          <div
            title="Default color for newly added Conductive Wire Bricks"
            className="ml-1 flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-1.5 py-1"
          >
            {BRICK_WIRE_COLORS.map((c) => (
              <button
                key={c.hex}
                onClick={() => setActiveBrickColor(c.hex)}
                title={`${c.name} Wire Brick`}
                className={`h-4 w-4 rounded-sm transition-transform ${
                  activeBrickColor === c.hex
                    ? 'scale-110 ring-2 ring-slate-900 ring-offset-1'
                    : 'hover:scale-105'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Right: View Switcher + Start Sim + Share */}
      <div className="flex items-center gap-2">
        <div className="hidden items-center rounded-xl border border-slate-200 bg-slate-100/80 p-0.5 lg:flex">
          {viewTabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setViewMode(tab.id)}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
                viewMode === tab.id
                  ? 'bg-white text-blue-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        <button
          onClick={toggleSimulation}
          className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
            isSimulating
              ? 'vb-sim-active bg-emerald-600 text-white hover:bg-emerald-700'
              : 'bg-slate-900 text-white hover:bg-slate-800'
          }`}
        >
          {isSimulating ? (
            <>
              <Square className="h-3.5 w-3.5" fill="currentColor" />
              Stop Simulation
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" fill="currentColor" />
              Start Simulation
            </>
          )}
        </button>

        <button
          onClick={() => setShareModalOpen(true)}
          className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
        >
          <Share2 className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Send To</span>
        </button>
      </div>
    </header>
  );
}
