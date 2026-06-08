import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, Ref } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

import { cn } from '@/lib/utils';
import type { usePdfTips } from '../hooks/features/usePdfTips';

const NOTE_POPOVER_WIDTH = 300;
const NOTE_POPOVER_ESTIMATED_HEIGHT = 180;
const NOTE_POPOVER_GAP = 12;
const NOTE_POPOVER_VIEWPORT_MARGIN = 16;

type MousePoint = {
  x: number;
  y: number;
};

type AnchorRect = {
  bottom: number;
  height: number;
  left: number;
  right: number;
  top: number;
  width: number;
};

type ActiveNotePopover =
  | {
      anchor: AnchorRect;
      element: HTMLElement;
      tipId: string;
      type: 'pinned';
    }
  | {
      point: MousePoint;
      tipId: string;
      type: 'hover';
    };

export function getPdfNoteMousePopoverStyle({
  mouse,
  popoverEstimatedHeight = NOTE_POPOVER_ESTIMATED_HEIGHT,
  popoverWidth = NOTE_POPOVER_WIDTH,
  viewportHeight = window.innerHeight,
  viewportWidth = window.innerWidth,
}: {
  mouse: MousePoint;
  popoverEstimatedHeight?: number;
  popoverWidth?: number;
  viewportHeight?: number;
  viewportWidth?: number;
}): CSSProperties {
  const preferredTop = mouse.y + NOTE_POPOVER_GAP;
  const top =
    preferredTop + popoverEstimatedHeight <= viewportHeight - NOTE_POPOVER_VIEWPORT_MARGIN
      ? preferredTop
      : Math.max(NOTE_POPOVER_VIEWPORT_MARGIN, mouse.y - popoverEstimatedHeight - NOTE_POPOVER_GAP);
  const left = Math.min(
    viewportWidth - popoverWidth - NOTE_POPOVER_VIEWPORT_MARGIN,
    Math.max(NOTE_POPOVER_VIEWPORT_MARGIN, mouse.x + NOTE_POPOVER_GAP)
  );

  return {
    left,
    position: 'fixed',
    top,
    width: popoverWidth,
  };
}

export function getPdfNotePinnedPopoverStyle({
  anchor,
  popoverEstimatedHeight = NOTE_POPOVER_ESTIMATED_HEIGHT,
  popoverWidth = NOTE_POPOVER_WIDTH,
  viewportHeight = window.innerHeight,
  viewportWidth = window.innerWidth,
}: {
  anchor: AnchorRect;
  popoverEstimatedHeight?: number;
  popoverWidth?: number;
  viewportHeight?: number;
  viewportWidth?: number;
}): CSSProperties {
  const centerX = anchor.left + anchor.width / 2;
  const fitsBelow =
    anchor.bottom + NOTE_POPOVER_GAP + popoverEstimatedHeight <= viewportHeight - NOTE_POPOVER_VIEWPORT_MARGIN;
  const top = fitsBelow
    ? anchor.bottom + NOTE_POPOVER_GAP
    : Math.max(NOTE_POPOVER_VIEWPORT_MARGIN, anchor.top - NOTE_POPOVER_GAP);
  const left = Math.min(
    viewportWidth - popoverWidth - NOTE_POPOVER_VIEWPORT_MARGIN,
    Math.max(NOTE_POPOVER_VIEWPORT_MARGIN, centerX - popoverWidth / 2)
  );

  return {
    left,
    position: 'fixed',
    top,
    transform: fitsBelow ? undefined : 'translateY(-100%)',
    width: popoverWidth,
  };
}

/**
 * Renders note markers for a single page. Hovering shows the note near the
 * pointer; clicking pins it until the user clicks away or closes it.
 */
export function PdfNoteOverlayPage({
  tips,
  pageNumber,
  onTipActivate,
}: {
  tips: Pick<ReturnType<typeof usePdfTips>, 'getTipsForPage'>;
  pageNumber: number;
  onTipActivate: (tipId: string) => void;
}) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const [activePopover, setActivePopover] = useState<ActiveNotePopover | null>(null);
  const pageTips = useMemo(
    () =>
      tips
        .getTipsForPage(pageNumber)
        .sort((a, b) => a.anchor.position.boundingRect.top - b.anchor.position.boundingRect.top),
    [pageNumber, tips]
  );
  const pinnedElement = activePopover?.type === 'pinned' ? activePopover.element : null;

  useEffect(() => {
    if (!pinnedElement) return;

    const closeOnOutsidePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (popoverRef.current?.contains(target)) return;

      setActivePopover(null);
    };
    const updatePinnedAnchor = () => {
      if (!pinnedElement.isConnected) {
        setActivePopover(null);
        return;
      }

      const rect = getNoteAnchorRect(pinnedElement);
      if (!rectIsVisible(rect)) {
        setActivePopover(null);
        return;
      }

      setActivePopover((current) =>
        current?.type === 'pinned' && current.element === pinnedElement
          ? { ...current, anchor: rectFromDomRect(rect) }
          : current
      );
    };

    document.addEventListener('pointerdown', closeOnOutsidePointerDown, true);
    window.addEventListener('resize', updatePinnedAnchor);
    window.addEventListener('scroll', updatePinnedAnchor, true);

    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointerDown, true);
      window.removeEventListener('resize', updatePinnedAnchor);
      window.removeEventListener('scroll', updatePinnedAnchor, true);
    };
  }, [pinnedElement]);

  const visibleTip = pageTips.find((tip) => tip.id === activePopover?.tipId) ?? null;

  return (
    <div className="pointer-events-none absolute inset-0 overflow-visible">
      {pageTips.map((tip) => (
        <div key={tip.id}>
          {tip.anchor.position.rects.map((rect, rectIndex) => (
            <button
              key={`${tip.id}-${rectIndex}`}
              type="button"
              aria-label={`Note: ${tip.body}`}
              onBlur={() => {
                setActivePopover((current) => (current?.type === 'hover' ? null : current));
              }}
              onClick={(event) => {
                onTipActivate(tip.id);
                setActivePopover({
                  anchor: rectFromDomRect(getNoteAnchorRect(event.currentTarget)),
                  element: event.currentTarget,
                  tipId: tip.id,
                  type: 'pinned',
                });
              }}
              onFocus={(event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                setActivePopover({
                  point: { x: rect.right, y: rect.bottom },
                  tipId: tip.id,
                  type: 'hover',
                });
              }}
              onMouseEnter={(event) => {
                setActivePopover((current) =>
                  current?.type === 'pinned'
                    ? current
                    : { point: { x: event.clientX, y: event.clientY }, tipId: tip.id, type: 'hover' }
                );
              }}
              onMouseLeave={() => {
                setActivePopover((current) => (current?.type === 'hover' ? null : current));
              }}
              onMouseMove={(event) => {
                setActivePopover((current) =>
                  current?.type === 'hover'
                    ? { point: { x: event.clientX, y: event.clientY }, tipId: tip.id, type: 'hover' }
                    : current
                );
              }}
              className="pointer-events-auto absolute cursor-pointer rounded-[2px] border-b-2 border-amber-400/80 transition-colors hover:bg-amber-300/25 focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:outline-none"
              style={{
                backgroundColor: tip.anchor.isActive ? 'rgba(251, 191, 36, 0.3)' : 'rgba(251, 191, 36, 0.16)',
                height: `${rect.height}px`,
                left: `${rect.left}px`,
                top: `${rect.top}px`,
                width: `${rect.width}px`,
              }}
            />
          ))}
        </div>
      ))}

      {visibleTip &&
        activePopover &&
        createPortal(
          <PdfNotePopover
            body={visibleTip.body}
            popover={activePopover}
            ref={popoverRef}
            onClose={() => setActivePopover(null)}
          />,
          document.body
        )}
    </div>
  );
}

function PdfNotePopover({
  body,
  onClose,
  popover,
  ref,
}: {
  body: string;
  onClose: () => void;
  popover: ActiveNotePopover;
  ref: Ref<HTMLDivElement>;
}) {
  const pinned = popover.type === 'pinned';

  return (
    <div
      ref={ref}
      className={cn(
        'z-[60] max-h-64 overflow-y-auto rounded-lg border border-cyan-300/70 bg-slate-950/95 p-4 text-sm leading-6 whitespace-pre-wrap text-slate-100 shadow-2xl shadow-cyan-950/40 backdrop-blur-md',
        pinned ? 'pointer-events-auto' : 'pointer-events-none'
      )}
      style={
        popover.type === 'pinned'
          ? getPdfNotePinnedPopoverStyle({ anchor: popover.anchor })
          : getPdfNoteMousePopoverStyle({ mouse: popover.point })
      }
    >
      {pinned && (
        <button
          type="button"
          aria-label="Close note"
          onClick={onClose}
          className="absolute top-2 right-2 flex size-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:outline-none"
        >
          <X className="size-4" />
        </button>
      )}
      <div className={cn(pinned && 'pr-8')}>{body}</div>
    </div>
  );
}

function rectFromDomRect(rect: DOMRect): AnchorRect {
  return {
    bottom: rect.bottom,
    height: rect.height,
    left: rect.left,
    right: rect.right,
    top: rect.top,
    width: rect.width,
  };
}

function rectIsVisible(rect: DOMRect) {
  return rect.bottom > 0 && rect.right > 0 && rect.top < window.innerHeight && rect.left < window.innerWidth;
}

function getNoteAnchorRect(element: HTMLElement): DOMRect {
  const noteButtons = Array.from(element.parentElement?.querySelectorAll<HTMLElement>('button') ?? [element]);
  const rects = noteButtons
    .map((button) => button.getBoundingClientRect())
    .filter((rect) => rect.width > 0 && rect.height > 0);

  if (rects.length === 0) return element.getBoundingClientRect();

  const left = Math.min(...rects.map((rect) => rect.left));
  const right = Math.max(...rects.map((rect) => rect.right));
  const top = Math.min(...rects.map((rect) => rect.top));
  const bottom = Math.max(...rects.map((rect) => rect.bottom));

  return new DOMRect(left, top, right - left, bottom - top);
}
