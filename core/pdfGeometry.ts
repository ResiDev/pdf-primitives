import type { PageViewport } from 'pdfjs-dist';

import { MAX_PDF_RECTS_TO_OPTIMIZE } from '@/lib/constants';
import type { LTWHP, PdfViewerInstance, PageRelativeRect, PageRelativePosition, ViewportPosition } from './types';
import type { Page } from './pdfDomTypes';

const isClientRectInsidePageRect = (clientRect: DOMRect, pageRect: DOMRect) =>
  clientRect.top >= pageRect.top &&
  clientRect.bottom <= pageRect.bottom &&
  clientRect.right <= pageRect.right &&
  clientRect.left >= pageRect.left;

const sortRects = (rects: LTWHP[]) =>
  rects.sort((a, b) => {
    const top = (a.pageNumber || 0) * a.top - (b.pageNumber || 0) * b.top;
    return top === 0 ? a.left - b.left : top;
  });

const sameLine = (a: LTWHP, b: LTWHP, yMargin = 5) =>
  a.pageNumber === b.pageNumber && Math.abs(a.top - b.top) < yMargin && Math.abs(a.height - b.height) < yMargin;

const overlaps = (a: LTWHP, b: LTWHP) =>
  a.pageNumber === b.pageNumber && a.left <= b.left && b.left <= a.left + a.width;

const inside = (a: LTWHP, b: LTWHP) =>
  a.pageNumber === b.pageNumber &&
  a.top > b.top &&
  a.left > b.left &&
  a.top + a.height < b.top + b.height &&
  a.left + a.width < b.left + b.width;

const nextTo = (a: LTWHP, b: LTWHP, xMargin = 10) => {
  const aRight = a.left + a.width;
  const bRight = b.left + b.width;
  return a.pageNumber === b.pageNumber && a.left <= b.left && aRight <= bRight && b.left - aRight <= xMargin;
};

const optimizeClientRects = (clientRects: LTWHP[]) => {
  const rects = sortRects(clientRects);
  const toRemove = new Set<LTWHP>();

  const firstPass = rects.filter((rect) => rects.every((otherRect) => !inside(rect, otherRect)));

  for (let passCount = 0; passCount <= 2; passCount += 1) {
    for (const a of firstPass) {
      for (const b of firstPass) {
        if (a === b || toRemove.has(a) || toRemove.has(b) || !sameLine(a, b)) continue;

        if (overlaps(a, b) || nextTo(a, b)) {
          a.width = Math.max(b.width - a.left + b.left, a.width);
          a.height = Math.max(a.height, b.height);
          toRemove.add(b);
        }
      }
    }
  }

  return firstPass.filter((rect) => !toRemove.has(rect));
};

export const getClientRects = (range: Range, pages: Page[]) => {
  const rects: LTWHP[] = [];

  for (const clientRect of Array.from(range.getClientRects())) {
    for (const page of pages) {
      const pageRect = page.node.getBoundingClientRect();
      if (
        isClientRectInsidePageRect(clientRect, pageRect) &&
        clientRect.width > 0 &&
        clientRect.height > 0 &&
        clientRect.width < pageRect.width &&
        clientRect.left > pageRect.left &&
        clientRect.height < pageRect.height
      ) {
        rects.push({
          top: clientRect.top + page.node.scrollTop - pageRect.top,
          left: clientRect.left + page.node.scrollLeft - pageRect.left,
          width: clientRect.width,
          height: clientRect.height,
          pageNumber: page.number,
        });
      }
    }
  }

  if (rects.length > MAX_PDF_RECTS_TO_OPTIMIZE) return rects;

  return optimizeClientRects(rects);
};

export const getBoundingRect = (clientRects: LTWHP[]): LTWHP => {
  const rects = clientRects.map(({ left, top, width, height, pageNumber }) => ({
    x0: left,
    x1: left + width,
    y0: top,
    y1: top + height,
    pageNumber,
  }));

  const firstPageNumber = Math.min(...rects.map((rect) => rect.pageNumber));
  const rectsWithSizeOnFirstPage = rects.filter(
    (rect) => (rect.x0 > 0 || rect.x1 > 0 || rect.y0 > 0 || rect.y1 > 0) && rect.pageNumber === firstPageNumber
  );

  const optimal = rectsWithSizeOnFirstPage.reduce((result, rect) => ({
    x0: Math.min(result.x0, rect.x0),
    x1: Math.max(result.x1, rect.x1),
    y0: Math.min(result.y0, rect.y0),
    y1: Math.max(result.y1, rect.y1),
    pageNumber: firstPageNumber,
  }));

  return {
    left: optimal.x0,
    top: optimal.y0,
    width: optimal.x1 - optimal.x0,
    height: optimal.y1 - optimal.y0,
    pageNumber: optimal.pageNumber,
  };
};

const viewportToPageRelative = (
  rect: LTWHP,
  { width, height }: { width: number; height: number }
): PageRelativeRect => ({
  height,
  pageNumber: rect.pageNumber,
  width,
  x1: rect.left,
  x2: rect.left + rect.width,
  y1: rect.top,
  y2: rect.top + rect.height,
});

export const viewportPositionToPageRelative = (
  { boundingRect, rects }: ViewportPosition,
  viewer: PdfViewerInstance
) => {
  const viewport = viewer.getPageView(boundingRect.pageNumber - 1).viewport;
  return {
    boundingRect: viewportToPageRelative(boundingRect, viewport),
    rects: rects.map((rect) => viewportToPageRelative(rect, viewport)),
  };
};

const pdfToViewport = (pdf: PageRelativeRect, viewport: PageViewport): LTWHP => {
  const [x1, y1, x2, y2] = viewport.convertToViewportRectangle([pdf.x1, pdf.y1, pdf.x2, pdf.y2]);

  return {
    left: Math.min(x1, x2),
    top: Math.min(y1, y2),
    width: Math.abs(x2 - x1),
    height: Math.abs(y1 - y2),
    pageNumber: pdf.pageNumber,
  };
};

export const pageRelativeToViewport = (
  pageRelative: PageRelativeRect,
  viewport: PageViewport,
  usePdfCoordinates = false
): LTWHP => {
  if (usePdfCoordinates) return pdfToViewport(pageRelative, viewport);

  const { width, height } = viewport;
  const x1 = (width * pageRelative.x1) / pageRelative.width;
  const y1 = (height * pageRelative.y1) / pageRelative.height;
  const x2 = (width * pageRelative.x2) / pageRelative.width;
  const y2 = (height * pageRelative.y2) / pageRelative.height;

  return {
    left: x1,
    top: y1,
    width: x2 - x1,
    height: y2 - y1,
    pageNumber: pageRelative.pageNumber,
  };
};

export const pageRelativePositionToViewport = (
  position: PageRelativePosition,
  viewer: PdfViewerInstance
): ViewportPosition => {
  const getViewport = (pageNumber: number) => viewer.getPageView(pageNumber - 1).viewport; // previous number because 1 index -> 0
  const boundingRect = pageRelativeToViewport(
    position.boundingRect,
    getViewport(position.boundingRect.pageNumber),
    position.usePdfCoordinates
  );
  const rects = position.rects.map((rect) =>
    pageRelativeToViewport(rect, getViewport(rect.pageNumber), position.usePdfCoordinates)
  );

  return {
    boundingRect,
    rects,
  };
};
