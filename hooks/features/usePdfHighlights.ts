import { useCallback, useMemo, useState } from 'react';

import { usePdfRuntime } from '../../core/PdfRuntimeContext';
import { pageRelativePositionToViewport } from '../../core/pdfGeometry';
import { usePdfPageNavigation } from '../primitives/usePdfPageNavigation';
import { usePdfTextSelection } from '../primitives/usePdfTextSelection';
import type { PdfAnchor, PdfHighlight, PdfHighlightColor, PdfViewportHighlight } from '../../core/types';

const DEFAULT_HIGHLIGHT_COLOR: PdfHighlightColor = 'yellow';

const createPdfId = (prefix: string) => {
  return `${prefix}-${crypto.randomUUID()}`;
};

export function usePdfHighlights(initialHighlights: PdfHighlight[] = []) {
  const { viewer } = usePdfRuntime();
  const { goToPagePosition } = usePdfPageNavigation();
  const { captureSelection, clearSelection } = usePdfTextSelection();
  const [activeHighlightId, setActiveHighlightId] = useState<string | null>(initialHighlights[0]?.id ?? null);
  const [highlights, setHighlights] = useState<PdfHighlight[]>(initialHighlights);

  const clearHighlights = useCallback(() => {
    setActiveHighlightId(null);
    setHighlights([]);
  }, []);

  const upsertHighlight = useCallback((highlight: PdfHighlight) => {
    setHighlights((current) => {
      const highlightIndex = current.findIndex((item) => item.id === highlight.id);
      if (highlightIndex === -1) return [...current, highlight];

      const next = [...current];
      next[highlightIndex] = highlight;
      return next;
    });
  }, []);

  const removeHighlight = useCallback((id: string) => {
    setHighlights((current) => current.filter((highlight) => highlight.id !== id));
    setActiveHighlightId((current) => (current === id ? null : current));
  }, []);

  const addHighlightFromSelection = useCallback(
    ({ color = DEFAULT_HIGHLIGHT_COLOR }: { color?: PdfHighlightColor } = {}) => {
      const capture = captureSelection();
      if (!capture) return null;

      const anchor: PdfAnchor = {
        id: createPdfId('anchor'),
        position: capture.selection.position,
        text: capture.selection.content.text,
      };
      const highlight: PdfHighlight = {
        anchor,
        color,
        id: createPdfId('highlight'),
      };

      upsertHighlight(highlight);
      setActiveHighlightId(highlight.id);
      clearSelection();

      return highlight;
    },
    [captureSelection, clearSelection, upsertHighlight]
  );

  const getHighlightsForPage = useCallback(
    (pageNumber: number): PdfViewportHighlight[] => {
      if (!viewer) return [];

      return highlights
        .filter((highlight) => highlight.anchor.position.rects.some((rect) => rect.pageNumber === pageNumber))
        .map((highlight) => {
          const viewportPosition = pageRelativePositionToViewport(highlight.anchor.position, viewer);

          return {
            ...highlight,
            anchor: {
              ...highlight.anchor,
              isActive: highlight.id === activeHighlightId,
              position: {
                boundingRect: viewportPosition.boundingRect,
                rects: viewportPosition.rects.filter((rect) => rect.pageNumber === pageNumber),
              },
            },
          };
        });
    },
    [activeHighlightId, highlights, viewer]
  );

  const scrollToHighlight = useCallback(
    (highlight: PdfHighlight) => {
      goToPagePosition(highlight.anchor.position);
    },
    [goToPagePosition]
  );

  const activeHighlight = useMemo(
    () => highlights.find((highlight) => highlight.id === activeHighlightId) ?? null,
    [activeHighlightId, highlights]
  );

  return {
    activeHighlight,
    activeHighlightId,
    addHighlightFromSelection,
    clearHighlights,
    getHighlightsForPage,
    highlights,
    removeHighlight,
    scrollToHighlight,
    setActiveHighlightId,
    setHighlights,
    upsertHighlight,
  };
}
