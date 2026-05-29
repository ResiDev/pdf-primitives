import { createCompactSearchDocumentBuilder } from './compactDocument';
import type { PdfSearchDocument, PdfSearchItem, PdfTextExtractionStrategy } from './types';

export async function createPdfSearchDocument<TDocument, TItem extends PdfSearchItem>(
  document: TDocument,
  strategy: PdfTextExtractionStrategy<TDocument, TItem>
): Promise<PdfSearchDocument<TItem>> {
  const builder = createCompactSearchDocumentBuilder<TItem>();
  const pageCount = await strategy.pageCount(document);

  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
    const items = await strategy.extractPageItems(document, pageNumber);

    for (const item of items) {
      builder.addItem(item, item.text);
    }

    if (pageNumber < pageCount) {
      builder.addPageBreak();
    }
  }

  return builder.build();
}
