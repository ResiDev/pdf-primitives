import type { PdfTextExtractionStrategy } from '../search/types';
import type { OxideSearchItem, PdfOxideDocument } from './types';

export const oxideSearchStrategy: PdfTextExtractionStrategy<PdfOxideDocument, OxideSearchItem> = {
  extractPageItems: (pdf, pageNumber) => {
    const pageIndex = pageNumber - 1;

    return pdf.extractWords(pageIndex).map((word) => ({
      kind: 'word',
      page: pageIndex,
      pageIndex,
      pageNumber,
      rects: [
        {
          height: word.height,
          width: word.width,
          x: word.x,
          y: word.y,
        },
      ],
      source: word,
      text: word.text,
    }));
  },
  pageCount: (pdf) => pdf.pageCount(),
};
