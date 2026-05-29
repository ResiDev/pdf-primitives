import { useCallback, useEffect, useRef, useState } from 'react';

import { usePdfRuntime } from '../../core/PdfRuntimeContext';
import { pageRelativeToViewport } from '../../core/pdfGeometry';
import type { PageRelativePosition } from '../../core/types';

export function usePdfPageNavigation() {
  const { containerNode, eventBus, getPageView, totalPages, viewer } = usePdfRuntime();
  const [currentPage, setCurrentPage] = useState(1);
  const viewerRef = useRef(viewer);

  viewerRef.current = viewer;

  useEffect(() => {
    if (!eventBus) return;

    const handlePageChange = (event: { pageNumber: number }) => {
      setCurrentPage(event.pageNumber);
    };

    eventBus.on('pagechanging', handlePageChange);

    return () => {
      eventBus.off('pagechanging', handlePageChange);
    };
  }, [eventBus]);

  useEffect(() => {
    setCurrentPage(1);
  }, [viewer]);

  const goToPage = useCallback(
    (pageNumber: number) => {
      if (pageNumber < 1 || pageNumber > totalPages) return;

      const currentViewer = viewerRef.current;
      if (currentViewer) {
        try {
          currentViewer.scrollPageIntoView({ pageNumber });
          return;
        } catch {
          // Fall back to the DOM below when pdf.js refuses to scroll hidden containers.
        }
      }

      const pageElement = containerNode?.querySelector(`.page[data-page-number="${pageNumber}"]`);
      pageElement?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setCurrentPage(pageNumber);
    },
    [containerNode, totalPages]
  );

  const goToPagePosition = useCallback(
    (position: PageRelativePosition) => {
      const currentViewer = viewerRef.current;
      if (!currentViewer) return;

      const { boundingRect, usePdfCoordinates } = position;
      const pageView = getPageView(boundingRect.pageNumber);
      if (!pageView) return;

      const viewportRect = pageRelativeToViewport(boundingRect, pageView.viewport, usePdfCoordinates);
      const targetTop = viewportRect.top + viewportRect.height / 2 - currentViewer.container.clientHeight / 2;

      currentViewer.scrollPageIntoView({
        pageNumber: boundingRect.pageNumber,
        destArray: [null, { name: 'XYZ' }, ...pageView.viewport.convertToPdfPoint(0, targetTop), 0],
      });
    },
    [getPageView]
  );

  return {
    currentPage,
    goToPage,
    goToPagePosition,
    totalPages,
  };
}
