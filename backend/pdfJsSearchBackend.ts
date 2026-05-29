import type { PdfSearchRect, PdfTextExtractionStrategy } from '../search/types';
import type { PdfJsSearchDocument, PdfJsSearchItem, PdfJsTextContentItem } from './types';

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

function getPdfJsTextItemRect(item: PdfJsTextContentItem): PdfSearchRect | undefined {
  const { height, transform, width } = item;
  if (!Array.isArray(transform) || transform.length < 6) return undefined;
  if (!isNumber(transform[4]) || !isNumber(transform[5]) || !isNumber(width) || !isNumber(height)) return undefined;

  return {
    height,
    width,
    x: transform[4],
    y: transform[5],
  };
}

export async function extractPdfJsSearchPageItems(
  pdf: PdfJsSearchDocument,
  pageNumber: number
): Promise<PdfJsSearchItem[]> {
  const page = await pdf.getPage(pageNumber);
  const textContent = await page.getTextContent();

  return textContent.items.map((item) => {
    const rect = getPdfJsTextItemRect(item);
    const text = item.hasEOL ? `${item.str ?? ''}\n` : (item.str ?? '');

    return {
      ...(item.hasEOL === undefined ? {} : { hasEOL: item.hasEOL }),
      kind: 'text-run',
      pageNumber,
      ...(rect ? { rects: [rect] } : {}),
      source: item,
      text,
    };
  });
}

export const pdfJsSearchStrategy: PdfTextExtractionStrategy<PdfJsSearchDocument, PdfJsSearchItem> = {
  extractPageItems: extractPdfJsSearchPageItems,
  pageCount: (pdf) => pdf.numPages,
};
