import { useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, RefObject } from 'react';

import type { PendingPdfSelection } from '../../core/pdfSelectionTypes';

export type PdfSelectionActionsPosition = {
  left: number;
  placeAbove: boolean;
  top: number;
};

export function getPdfSelectionActionsPosition({
  anchor,
  elementHeight,
  elementWidth,
  gap = 8,
  parentWidth,
}: {
  anchor: PendingPdfSelection['anchor'];
  elementHeight: number;
  elementWidth: number;
  gap?: number;
  parentWidth: number;
}): PdfSelectionActionsPosition {
  const half = elementWidth / 2;
  const minX = half + gap;
  const maxX = parentWidth - gap - half;
  const left = Math.min(Math.max(anchor.x, minX), Math.max(minX, maxX));
  const placeAbove = anchor.top - elementHeight - gap >= gap;
  const top = placeAbove ? anchor.top - elementHeight - gap : anchor.bottom + gap;

  return { left, placeAbove, top };
}

export function getPdfSelectionActionsStyle({
  position,
  selection,
}: {
  position: PdfSelectionActionsPosition | null;
  selection: Pick<PendingPdfSelection, 'anchor'>;
}): CSSProperties {
  return {
    left: position?.left ?? selection.anchor.x,
    top: position?.top ?? selection.anchor.top,
    visibility: position ? 'visible' : 'hidden',
  };
}

export function usePdfSelectionActionsPosition({
  gap = 8,
  selection,
}: {
  gap?: number;
  selection: Pick<PendingPdfSelection, 'anchor'>;
}): {
  position: PdfSelectionActionsPosition | null;
  ref: RefObject<HTMLElement | null>;
  style: CSSProperties;
} {
  const ref = useRef<HTMLElement | null>(null);
  const [position, setPosition] = useState<PdfSelectionActionsPosition | null>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    const parent = element?.offsetParent;
    if (!element || !(parent instanceof HTMLElement)) return;

    setPosition(
      getPdfSelectionActionsPosition({
        anchor: selection.anchor,
        elementHeight: element.offsetHeight,
        elementWidth: element.offsetWidth,
        gap,
        parentWidth: parent.clientWidth,
      })
    );
  }, [gap, selection]);

  return {
    position,
    ref,
    style: getPdfSelectionActionsStyle({ position, selection }),
  };
}
