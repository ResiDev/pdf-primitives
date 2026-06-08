import { Bot, Copy, NotebookPen, type LucideIcon } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';

import { cn } from '@/lib/utils';
import type { PendingPdfSelection } from './pdfSelectionTypes';

export function PdfSelectionActions({
  onAddNote,
  onCopy,
  onSend,
  selection,
}: {
  onAddNote: () => void;
  onCopy: () => void;
  onSend: () => void;
  selection: PendingPdfSelection;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ left: number; placeAbove: boolean; top: number } | null>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    const parent = element?.offsetParent;
    if (!element || !(parent instanceof HTMLElement)) return;

    const gap = 8;
    const half = element.offsetWidth / 2;
    const minX = half + gap;
    const maxX = parent.clientWidth - gap - half;
    const left = Math.min(Math.max(selection.anchor.x, minX), Math.max(minX, maxX));
    const placeAbove = selection.anchor.top - element.offsetHeight - gap >= gap;
    const top = placeAbove ? selection.anchor.top - element.offsetHeight - gap : selection.anchor.bottom + gap;

    setPosition({ left, placeAbove, top });
  }, [selection]);

  return (
    <div
      ref={ref}
      onPointerDown={(event) => event.stopPropagation()}
      style={{
        left: position?.left ?? selection.anchor.x,
        top: position?.top ?? selection.anchor.top,
        visibility: position ? 'visible' : 'hidden',
      }}
      className={cn(
        'absolute z-30 flex w-max max-w-[calc(100%-16px)] -translate-x-1/2 flex-nowrap items-center gap-0.5 rounded-xl border border-slate-700/70',
        'bg-slate-900/95 p-1 shadow-xl shadow-black/50 backdrop-blur-md',
        'animate-in fade-in-0 zoom-in-95 duration-150',
        position?.placeAbove === false ? 'origin-top' : 'origin-bottom'
      )}
    >
      <span className="shrink-0 px-2 text-[11px] font-medium whitespace-nowrap text-slate-400 tabular-nums">
        {selection.wordCount} {selection.wordCount === 1 ? 'word' : 'words'}
      </span>
      <span className="mx-0.5 h-5 w-px shrink-0 bg-slate-700/70" />
      <SelectionActionButton icon={Bot} label="Use as source" onClick={onSend} variant="primary" />
      <SelectionActionButton icon={Copy} label="Copy" onClick={onCopy} />
      <SelectionActionButton icon={NotebookPen} label="Note" onClick={onAddNote} />
    </div>
  );
}

function SelectionActionButton({
  icon: Icon,
  label,
  onClick,
  variant = 'default',
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  variant?: 'default' | 'primary';
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors',
        variant === 'primary' ? 'text-blue-200 hover:bg-blue-500/15' : 'text-slate-200 hover:bg-slate-800'
      )}
    >
      <Icon className="size-3.5" />
      {label}
    </button>
  );
}
