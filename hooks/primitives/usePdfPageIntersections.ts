import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { usePdfRuntime } from '../../core/PdfRuntimeContext';
import type { PdfPageIntersection } from '../../core/types';

const OBSERVER_THRESHOLDS = [0, 0.01, 0.25, 0.5, 0.75, 1];

const getPageNumber = (element: Element) => {
  const rawPageNumber = element.getAttribute('data-page-number');
  if (!rawPageNumber) return null;

  const pageNumber = Number(rawPageNumber);
  return Number.isInteger(pageNumber) ? pageNumber : null;
};

const sortPageIntersections = (pages: PdfPageIntersection[]) =>
  [...pages].sort((a, b) => {
    const top = a.top - b.top;
    return top === 0 ? a.pageNumber - b.pageNumber : top;
  });

export function usePdfPageIntersections() {
  const { containerNode, eventBus, status, totalPages } = usePdfRuntime();
  const [pageIntersections, setPageIntersections] = useState<PdfPageIntersection[]>([]);
  const pageIntersectionsRef = useRef(new Map<number, PdfPageIntersection>());

  const publishPageIntersections = useCallback(() => {
    setPageIntersections(sortPageIntersections(Array.from(pageIntersectionsRef.current.values())));
  }, []);

  useEffect(() => {
    pageIntersectionsRef.current.clear();
    setPageIntersections([]);
  }, [totalPages]);

  useEffect(() => {
    if (!containerNode || status !== 'ready' || typeof IntersectionObserver === 'undefined') return;

    const observedPages = new Set<Element>();
    const pageIntersectionEntries = pageIntersectionsRef.current;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const pageNumber = getPageNumber(entry.target);
          if (!pageNumber) continue;

          if (entry.isIntersecting && entry.intersectionRatio > 0) {
            pageIntersectionEntries.set(pageNumber, {
              intersectionRatio: entry.intersectionRatio,
              pageNumber,
              top: entry.boundingClientRect.top,
            });
          } else {
            pageIntersectionEntries.delete(pageNumber);
          }
        }

        publishPageIntersections();
      },
      {
        root: containerNode,
        threshold: OBSERVER_THRESHOLDS,
      }
    );

    const observePages = () => {
      for (const page of Array.from(containerNode.querySelectorAll('.page[data-page-number]'))) {
        if (observedPages.has(page)) continue;
        observedPages.add(page);
        observer.observe(page);
      }
    };

    const scheduleObservePages = () => {
      requestAnimationFrame(observePages);
    };

    observePages();
    eventBus?.on('pagesinit', scheduleObservePages);
    eventBus?.on('pagerendered', scheduleObservePages);
    eventBus?.on('scalechanging', scheduleObservePages);

    return () => {
      eventBus?.off('pagesinit', scheduleObservePages);
      eventBus?.off('pagerendered', scheduleObservePages);
      eventBus?.off('scalechanging', scheduleObservePages);
      observer.disconnect();
      pageIntersectionEntries.clear();
    };
  }, [containerNode, eventBus, status, publishPageIntersections]);

  const mostIntersectingPage = useMemo(
    () =>
      pageIntersections.reduce<PdfPageIntersection | null>((result, page) => {
        if (!result || page.intersectionRatio > result.intersectionRatio) return page;
        return result;
      }, null),
    [pageIntersections]
  );

  const mostIntersectingPageNumber = useMemo(() => {
    if (mostIntersectingPage) return mostIntersectingPage.pageNumber;
    if (pageIntersections.length === 0) return 1;

    return pageIntersections[0].pageNumber;
  }, [mostIntersectingPage, pageIntersections]);

  return {
    intersectingPageNumbers: pageIntersections.map((page) => page.pageNumber),
    intersectingPages: pageIntersections,
    mostIntersectingPage,
    mostIntersectingPageNumber,
  };
}
