import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { usePdfRuntime } from '../core/PdfRuntimeContext';
import { usePdfPageOverlayLayers } from '../hooks/primitives/usePdfPageOverlayLayers';

export function PdfRuntimeOverlays({
  children,
}: {
  children: (page: { pageNumber: number }) => ReactNode;
}) {
  const { containerNode, eventBus, getPageView, pdfDocument, status, totalPages } = usePdfRuntime();
  const { pageOverlayLayers } = usePdfPageOverlayLayers({
    containerNode,
    eventBus,
    getPageView,
    pdfDocument,
    status,
    totalPages,
  });

  return (
    <>
      {pageOverlayLayers.map(({ element, pageNumber }) =>
        createPortal(children({ pageNumber }), element, `pdf-page-overlay-${pageNumber}`)
      )}
    </>
  );
}
