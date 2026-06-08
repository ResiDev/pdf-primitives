import { describe, expect, it } from 'vitest';

import { searchItemsToPosition } from '../../search/searchItemsToPosition';
import type { PdfSearchItem } from '../../search/types';

const item = (pageNumber: number, x: number, y: number, width: number, height: number): PdfSearchItem => ({
  pageNumber,
  rects: [{ height, width, x, y }],
  text: 'x',
});

describe('searchItemsToPosition', () => {
  it('returns null when there are no rects', () => {
    expect(searchItemsToPosition([])).toBeNull();
    expect(searchItemsToPosition([{ pageNumber: 1, text: 'x' }])).toBeNull();
  });

  it('converts a rect {x,y,w,h} into PDF-space x1/y1/x2/y2 corners', () => {
    const position = searchItemsToPosition([item(3, 10, 20, 100, 12)]);
    expect(position).toMatchObject({
      usePdfCoordinates: true,
      rects: [{ pageNumber: 3, x1: 10, y1: 20, x2: 110, y2: 32 }],
      boundingRect: { pageNumber: 3, x1: 10, y1: 20, x2: 110, y2: 32 },
    });
  });

  it('unions rects on the same page into the bounding rect', () => {
    const position = searchItemsToPosition([item(1, 10, 20, 40, 10), item(1, 60, 18, 30, 10)]);
    expect(position?.boundingRect).toMatchObject({ pageNumber: 1, x1: 10, y1: 18, x2: 90, y2: 30 });
    expect(position?.rects).toHaveLength(2);
  });

  it('keeps all rects but anchors the bounding rect to the first matched page', () => {
    // A match spanning a page break: the bounding rect (scroll target) stays on page 1.
    const position = searchItemsToPosition([item(1, 10, 20, 40, 10), item(2, 5, 700, 50, 10)]);
    expect(position?.boundingRect).toMatchObject({ pageNumber: 1, x1: 10, x2: 50 });
    expect(position?.rects.map((rect) => rect.pageNumber)).toEqual([1, 2]);
  });
});
