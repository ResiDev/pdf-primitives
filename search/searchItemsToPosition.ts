import type { PageRelativePosition, PageRelativeRect } from '../core/types';
import type { PdfSearchItem } from './types';

/**
 * Turns matched search items (each carrying PDF-space rects + a page number)
 * into a stable, page-relative position. The bounding rect is taken from the
 * first matched page so navigation scrolls to where the match begins.
 */
export function searchItemsToPosition(items: PdfSearchItem[]): PageRelativePosition | null {
  const rects: PageRelativeRect[] = [];
  for (const item of items) {
    for (const rect of item.rects ?? []) {
      rects.push({
        height: 0,
        pageNumber: item.pageNumber,
        width: 0,
        x1: rect.x,
        x2: rect.x + rect.width,
        y1: rect.y,
        y2: rect.y + rect.height,
      });
    }
  }
  if (!rects.length) return null;

  const firstPage = rects[0].pageNumber;
  const firstPageRects = rects.filter((rect) => rect.pageNumber === firstPage);
  const boundingRect: PageRelativeRect = {
    height: 0,
    pageNumber: firstPage,
    width: 0,
    x1: Math.min(...firstPageRects.map((rect) => rect.x1)),
    x2: Math.max(...firstPageRects.map((rect) => rect.x2)),
    y1: Math.min(...firstPageRects.map((rect) => rect.y1)),
    y2: Math.max(...firstPageRects.map((rect) => rect.y2)),
  };

  // Rects come from pdf.js text transforms, so they are PDF user-space coordinates.
  return { boundingRect, rects, usePdfCoordinates: true };
}
