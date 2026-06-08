import type { PDFDocumentProxy } from 'pdfjs-dist';

import type { PdfSearchItem, PdfTextExtractionStrategy } from './types';

/**
 * Extraction strategy that turns a pdf.js document into searchable items, one
 * per text-content fragment, each tagged with its page number and a rect in
 * PDF user-space coordinates. Storing PDF-space rects lets matches be converted
 * to viewport positions via the existing geometry (`usePdfCoordinates: true`)
 * without depending on a rendered text layer — so off-screen pages resolve too.
 */
export const pdfjsTextStrategy: PdfTextExtractionStrategy<PDFDocumentProxy, PdfSearchItem> = {
  pageCount(document) {
    return document.numPages;
  },

  async extractPageItems(document, pageNumber) {
    const page = await document.getPage(pageNumber);
    const textContent = await page.getTextContent();
    const items: PdfSearchItem[] = [];

    for (const item of textContent.items) {
      // Marked-content entries carry no glyphs; only TextItems have `str`/`transform`.
      if (!('str' in item) || !('transform' in item)) continue;

      const [, , , , x, y] = item.transform;
      items.push({
        pageNumber,
        rects: [{ height: item.height, width: item.width, x, y }],
        text: item.str,
      });
    }

    return items;
  },
};
