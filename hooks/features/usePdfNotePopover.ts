import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, FocusEvent, MouseEvent, RefObject } from 'react';

const NOTE_POPOVER_WIDTH = 300;
const NOTE_POPOVER_ESTIMATED_HEIGHT = 180;
const NOTE_POPOVER_GAP = 12;
const NOTE_POPOVER_VIEWPORT_MARGIN = 16;

export type PdfNoteMousePoint = {
  x: number;
  y: number;
};

export type PdfNoteAnchorRect = {
  bottom: number;
  height: number;
  left: number;
  right: number;
  top: number;
  width: number;
};

export type ActivePdfNotePopover =
  | {
      anchor: PdfNoteAnchorRect;
      element: HTMLElement;
      tipId: string;
      type: 'pinned';
    }
  | {
      point: PdfNoteMousePoint;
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
  mouse: PdfNoteMousePoint;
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
  anchor: PdfNoteAnchorRect;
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

export function getPdfNotePopoverStyle(popover: ActivePdfNotePopover): CSSProperties {
  return popover.type === 'pinned'
    ? getPdfNotePinnedPopoverStyle({ anchor: popover.anchor })
    : getPdfNoteMousePopoverStyle({ mouse: popover.point });
}

export function rectFromDomRect(rect: DOMRect): PdfNoteAnchorRect {
  return {
    bottom: rect.bottom,
    height: rect.height,
    left: rect.left,
    right: rect.right,
    top: rect.top,
    width: rect.width,
  };
}

export function rectIsVisible(
  rect: DOMRect,
  {
    viewportHeight = window.innerHeight,
    viewportWidth = window.innerWidth,
  }: {
    viewportHeight?: number;
    viewportWidth?: number;
  } = {}
) {
  return rect.bottom > 0 && rect.right > 0 && rect.top < viewportHeight && rect.left < viewportWidth;
}

export function getPdfNoteAnchorRect(element: HTMLElement): DOMRect {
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

export function usePdfNotePopover({
  onTipActivate,
}: {
  onTipActivate?: (tipId: string) => void;
} = {}): {
  activePopover: ActivePdfNotePopover | null;
  activeTipId: string | null;
  clearPopover: () => void;
  getMarkerProps: (tipId: string) => {
    onBlur: () => void;
    onClick: (event: MouseEvent<HTMLElement>) => void;
    onFocus: (event: FocusEvent<HTMLElement>) => void;
    onMouseEnter: (event: MouseEvent<HTMLElement>) => void;
    onMouseLeave: () => void;
    onMouseMove: (event: MouseEvent<HTMLElement>) => void;
  };
  popoverRef: RefObject<HTMLElement | null>;
  setActivePopover: (popover: ActivePdfNotePopover | null) => void;
} {
  const popoverRef = useRef<HTMLElement | null>(null);
  const [activePopover, setActivePopover] = useState<ActivePdfNotePopover | null>(null);
  const pinnedElement = activePopover?.type === 'pinned' ? activePopover.element : null;

  const clearPopover = useCallback(() => setActivePopover(null), []);

  useEffect(() => {
    if (!pinnedElement) return;

    const ownerDocument = pinnedElement.ownerDocument;
    const ownerWindow = ownerDocument.defaultView ?? window;
    const closeOnOutsidePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof ownerWindow.Node)) return;
      if (popoverRef.current?.contains(target)) return;

      setActivePopover(null);
    };
    const updatePinnedAnchor = () => {
      if (!pinnedElement.isConnected) {
        setActivePopover(null);
        return;
      }

      const rect = getPdfNoteAnchorRect(pinnedElement);
      if (!rectIsVisible(rect, { viewportHeight: ownerWindow.innerHeight, viewportWidth: ownerWindow.innerWidth })) {
        setActivePopover(null);
        return;
      }

      setActivePopover((current) =>
        current?.type === 'pinned' && current.element === pinnedElement
          ? { ...current, anchor: rectFromDomRect(rect) }
          : current
      );
    };

    ownerDocument.addEventListener('pointerdown', closeOnOutsidePointerDown, true);
    ownerWindow.addEventListener('resize', updatePinnedAnchor);
    ownerWindow.addEventListener('scroll', updatePinnedAnchor, true);

    return () => {
      ownerDocument.removeEventListener('pointerdown', closeOnOutsidePointerDown, true);
      ownerWindow.removeEventListener('resize', updatePinnedAnchor);
      ownerWindow.removeEventListener('scroll', updatePinnedAnchor, true);
    };
  }, [pinnedElement]);

  const getMarkerProps = useCallback(
    (tipId: string) => ({
      onBlur: () => {
        setActivePopover((current) => (current?.type === 'hover' ? null : current));
      },
      onClick: (event: MouseEvent<HTMLElement>) => {
        onTipActivate?.(tipId);
        setActivePopover({
          anchor: rectFromDomRect(getPdfNoteAnchorRect(event.currentTarget)),
          element: event.currentTarget,
          tipId,
          type: 'pinned',
        });
      },
      onFocus: (event: FocusEvent<HTMLElement>) => {
        const rect = event.currentTarget.getBoundingClientRect();
        setActivePopover({
          point: { x: rect.right, y: rect.bottom },
          tipId,
          type: 'hover',
        });
      },
      onMouseEnter: (event: MouseEvent<HTMLElement>) => {
        setActivePopover((current) =>
          current?.type === 'pinned'
            ? current
            : { point: { x: event.clientX, y: event.clientY }, tipId, type: 'hover' }
        );
      },
      onMouseLeave: () => {
        setActivePopover((current) => (current?.type === 'hover' ? null : current));
      },
      onMouseMove: (event: MouseEvent<HTMLElement>) => {
        setActivePopover((current) =>
          current?.type === 'hover'
            ? { point: { x: event.clientX, y: event.clientY }, tipId, type: 'hover' }
            : current
        );
      },
    }),
    [onTipActivate]
  );

  return {
    activePopover,
    activeTipId: activePopover?.tipId ?? null,
    clearPopover,
    getMarkerProps,
    popoverRef,
    setActivePopover,
  };
}
