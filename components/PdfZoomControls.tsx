import { Maximize2, Minus, Plus } from 'lucide-react';

export function PdfZoomControls({
  onFit,
  onZoomIn,
  onZoomOut,
}: {
  onFit: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
}) {
  return (
    <div className="flex min-w-0 flex-1 items-center justify-center gap-1">
      <button
        type="button"
        onClick={onZoomOut}
        className="rounded-md p-1 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
        aria-label="Zoom out"
      >
        <Minus className="size-4" />
      </button>
      <button
        type="button"
        onClick={onFit}
        className="rounded-md p-1 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
        aria-label="Fit PDF to screen"
      >
        <Maximize2 className="size-4" />
      </button>
      <button
        type="button"
        onClick={onZoomIn}
        className="rounded-md p-1 text-slate-300 transition-colors hover:bg-slate-800 hover:text-white"
        aria-label="Zoom in"
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}
