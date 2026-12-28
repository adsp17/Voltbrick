import { useMemo, useState } from 'react';
import { Check, Copy, Link2, Package, X } from 'lucide-react';
import { encodeCircuitToHash } from '../engine/share';
import { useWorkbenchStore } from '../store/useWorkbenchStore';

export function ShareModal() {
  const { shareModalOpen, setShareModalOpen, projectTitle, bricks, setViewMode } =
    useWorkbenchStore();
  const [copied, setCopied] = useState(false);

  const shareUrl = useMemo(() => {
    if (!shareModalOpen || typeof window === 'undefined') return '';
    const hash = encodeCircuitToHash(projectTitle, bricks);
    return `${window.location.origin}${window.location.pathname}${hash}`;
  }, [shareModalOpen, projectTitle, bricks]);

  if (!shareModalOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <Link2 className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Share VoltBrick Build</h2>
              <p className="text-[11px] text-slate-500">
                Zero-account classroom link — opens your exact 3D LEGO stack
              </p>
            </div>
          </div>
          <button
            onClick={() => setShareModalOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4">
          <label className="text-[11px] font-semibold text-slate-600">Shareable Link</label>
          <div className="mt-1.5 flex items-center gap-2">
            <input
              readOnly
              value={shareUrl}
              className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] text-slate-700 focus:outline-none"
            />
            <button
              onClick={handleCopy}
              className="flex shrink-0 items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center gap-2.5">
            <Package className="h-5 w-5 text-emerald-600" />
            <div>
              <div className="text-xs font-bold text-slate-800">Export Physical Kit BOM</div>
              <div className="text-[10px] text-slate-500">
                {bricks.length} modular LEGO bricks on board
              </div>
            </div>
          </div>
          <button
            onClick={() => {
              setShareModalOpen(false);
              setViewMode('components');
            }}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
          >
            View BOM
          </button>
        </div>
      </div>
    </div>
  );
}
