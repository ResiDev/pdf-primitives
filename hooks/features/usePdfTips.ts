import { useCallback, useMemo, useState } from 'react';

import { usePdfRuntime } from '../../core/PdfRuntimeContext';
import { pageRelativePositionToViewport } from '../../core/pdfGeometry';
import { usePdfPageNavigation } from '../primitives/usePdfPageNavigation';
import { usePdfTextSelection } from '../primitives/usePdfTextSelection';
import type { PdfAnchor, PdfTip, PdfViewportTip } from '../../core/types';

const createPdfId = (prefix: string) => {
  return `${prefix}-${crypto.randomUUID()}`;
};

export function usePdfTips(initialTips: PdfTip[] = []) {
  const { viewer } = usePdfRuntime();
  const { goToPagePosition } = usePdfPageNavigation();
  const { captureSelection, clearSelection } = usePdfTextSelection();
  const [activeTipId, setActiveTipId] = useState<string | null>(initialTips[0]?.id ?? null);
  const [tips, setTips] = useState<PdfTip[]>(initialTips);

  const clearTips = useCallback(() => {
    setActiveTipId(null);
    setTips([]);
  }, []);

  const upsertTip = useCallback((tip: PdfTip) => {
    setTips((current) => {
      const tipIndex = current.findIndex((item) => item.id === tip.id);
      if (tipIndex === -1) return [...current, tip];

      const next = [...current];
      next[tipIndex] = tip;
      return next;
    });
  }, []);

  const removeTip = useCallback((id: string) => {
    setTips((current) => current.filter((tip) => tip.id !== id));
    setActiveTipId((current) => (current === id ? null : current));
  }, []);

  const addTipFromSelection = useCallback(
    (body: string) => {
      const trimmedBody = body.trim();
      if (!trimmedBody) return null;

      const capture = captureSelection();
      if (!capture) return null;

      const anchor: PdfAnchor = {
        id: createPdfId('anchor'),
        position: capture.selection.position,
        text: capture.selection.content.text,
      };
      const tip: PdfTip = {
        anchor,
        body: trimmedBody,
        id: createPdfId('tip'),
      };

      upsertTip(tip);
      setActiveTipId(tip.id);
      clearSelection();

      return tip;
    },
    [captureSelection, clearSelection, upsertTip]
  );

  const getTipsForPage = useCallback(
    (pageNumber: number): PdfViewportTip[] => {
      if (!viewer) return [];

      return tips
        .filter((tip) => tip.anchor.position.rects.some((rect) => rect.pageNumber === pageNumber))
        .map((tip) => {
          const viewportPosition = pageRelativePositionToViewport(tip.anchor.position, viewer);

          return {
            ...tip,
            anchor: {
              ...tip.anchor,
              isActive: tip.id === activeTipId,
              position: {
                boundingRect: viewportPosition.boundingRect,
                rects: viewportPosition.rects.filter((rect) => rect.pageNumber === pageNumber),
              },
            },
          };
        });
    },
    [activeTipId, tips, viewer]
  );

  const scrollToTip = useCallback(
    (tip: PdfTip) => {
      goToPagePosition(tip.anchor.position);
    },
    [goToPagePosition]
  );

  const activeTip = useMemo(() => tips.find((tip) => tip.id === activeTipId) ?? null, [activeTipId, tips]);

  return {
    activeTip,
    activeTipId,
    addTipFromSelection,
    clearTips,
    getTipsForPage,
    removeTip,
    scrollToTip,
    setActiveTipId,
    setTips,
    tips,
    upsertTip,
  };
}
