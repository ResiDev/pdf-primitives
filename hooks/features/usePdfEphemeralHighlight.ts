import { useCallback, useEffect, useRef, useState } from 'react';

import { usePdfRuntime } from '../../core/PdfRuntimeContext';
import { getOwnerWindow } from '../../core/pdfDom';
import { pageRelativePositionToViewport } from '../../core/pdfGeometry';
import { usePdfPageNavigation } from '../primitives/usePdfPageNavigation';
import type { LTWHP, PageRelativePosition } from '../../core/types';

const DEFAULT_DURATION_MS = 5000;

const createEphemeralId = () => `ephemeral-${crypto.randomUUID()}`;

type EphemeralHighlight = {
  id: string;
  position: PageRelativePosition;
};

type EphemeralViewportHighlight = {
  id: string;
  rects: LTWHP[];
};

type FlashOptions = {
  /** Override the auto-dismiss timeout for a single flash. `0` keeps it until click-away. */
  durationMs?: number;
};

export type UsePdfEphemeralHighlightOptions = {
  /** Auto-dismiss timeout in ms. `0` disables the timeout (click-away only). Defaults to 5000. */
  durationMs?: number;
};

/**
 * Temporary, "flash" highlights on the PDF: scroll a target into view and draw
 * a transient overlay over it until the user clicks away (or a timeout elapses).
 */
export function usePdfEphemeralHighlight({ durationMs = DEFAULT_DURATION_MS }: UsePdfEphemeralHighlightOptions = {}) {
  const { containerNode, viewer } = usePdfRuntime();
  const { goToPagePosition } = usePdfPageNavigation();
  const [highlight, setHighlight] = useState<EphemeralHighlight | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const clear = useCallback(() => {
    clearTimer();
    setHighlight(null);
  }, [clearTimer]);

  const flashAt = useCallback(
    (position: PageRelativePosition, { durationMs: overrideDuration }: FlashOptions = {}) => {
      clearTimer();
      const id = createEphemeralId();
      setHighlight({ id, position });
      goToPagePosition(position);

      const effectiveDuration = overrideDuration ?? durationMs;
      if (effectiveDuration > 0) {
        timerRef.current = setTimeout(() => {
          timerRef.current = null;
          setHighlight((current) => (current?.id === id ? null : current));
        }, effectiveDuration);
      }
    },
    [clearTimer, durationMs, goToPagePosition]
  );

  const getHighlightForPage = useCallback(
    (pageNumber: number): EphemeralViewportHighlight | null => {
      if (!viewer || !highlight) return null;
      if (!highlight.position.rects.some((rect) => rect.pageNumber === pageNumber)) return null;

      const viewportPosition = pageRelativePositionToViewport(highlight.position, viewer);
      const rects = viewportPosition.rects.filter((rect) => rect.pageNumber === pageNumber);
      if (!rects.length) return null;

      return { id: highlight.id, rects };
    },
    [highlight, viewer]
  );

  // Dismiss on click-away or Escape. Programmatic scrolling is intentionally NOT
  // a dismissal trigger so the highlight survives the scroll-into-view and lets
  // the reader scroll around it.
  useEffect(() => {
    if (!highlight || !containerNode) return;

    const ownerWindow = getOwnerWindow(containerNode);
    const handlePointerDown = () => clear();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') clear();
    };

    ownerWindow.addEventListener('pointerdown', handlePointerDown);
    ownerWindow.addEventListener('keydown', handleKeyDown);
    return () => {
      ownerWindow.removeEventListener('pointerdown', handlePointerDown);
      ownerWindow.removeEventListener('keydown', handleKeyDown);
    };
  }, [clear, containerNode, highlight]);

  useEffect(() => clearTimer, [clearTimer]);

  return {
    clear,
    flashAt,
    getHighlightForPage,
    isActive: highlight !== null,
  };
}
