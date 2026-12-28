import { Component, useEffect, type ErrorInfo, type ReactNode } from 'react';
import { TopBar } from './components/TopBar';
import { Viewport3D } from './components/Viewport3D';
import { ComponentPanel } from './components/ComponentPanel';
import { InspectorPanel } from './components/InspectorPanel';
import { SchematicView } from './components/SchematicView';
import { BomView } from './components/BomView';
import { ShareModal } from './components/ShareModal';
import { useWorkbenchStore } from './store/useWorkbenchStore';

class CanvasErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  state = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('3D Viewport error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center bg-slate-50 p-6 text-center">
          <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">3D WebGL View Interrupted</h2>
            <p className="mt-2 text-xs text-slate-500">
              {this.state.message || 'Your browser could not initialize the 3D canvas.'}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-600"
            >
              Reload Workbench
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const {
    viewMode,
    projectionMode,
    catalogDragKind,
    rotateCatalogDrag,
    rotateSelectedBrick,
    deleteSelected,
    copySelectedBrick,
    pasteBrick,
    duplicateSelectedBrick,
    nudgeSelectedLayer,
    triggerCameraPreset,
    undo,
    redo,
    toggleSimulation,
  } = useWorkbenchStore();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        if (catalogDragKind) rotateCatalogDrag();
        else rotateSelectedBrick();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        nudgeSelectedLayer(1);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        nudgeSelectedLayer(-1);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteSelected();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        triggerCameraPreset(projectionMode === 'orthographic' ? 'top' : 'iso');
      } else if (e.key === ' ') {
        e.preventDefault();
        toggleSimulation();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        copySelectedBrick();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        pasteBrick();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        duplicateSelectedBrick();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z')
      ) {
        e.preventDefault();
        redo();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    projectionMode,
    catalogDragKind,
    rotateCatalogDrag,
    rotateSelectedBrick,
    deleteSelected,
    copySelectedBrick,
    pasteBrick,
    duplicateSelectedBrick,
    nudgeSelectedLayer,
    triggerCameraPreset,
    undo,
    redo,
    toggleSimulation,
  ]);

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#f4f7fb]">
      <TopBar />

      <main className="relative flex min-h-0 flex-1 overflow-hidden">
        <div className="relative min-w-0 flex-1">
          {viewMode === 'builder' && (
            <CanvasErrorBoundary>
              <Viewport3D />
              <InspectorPanel />
            </CanvasErrorBoundary>
          )}
          {viewMode === 'schematic' && <SchematicView />}
          {viewMode === 'components' && <BomView />}
        </div>

        {viewMode !== 'components' && <ComponentPanel />}
      </main>

      <ShareModal />
    </div>
  );
}
