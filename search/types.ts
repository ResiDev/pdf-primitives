import type { CompactSearchDocument } from './compactDocument';

export type MaybePromise<T> = T | Promise<T>;

export type PdfSearchItemKind = 'text-run' | 'word';

export type PdfSearchRect = {
  height: number;
  width: number;
  x: number;
  y: number;
};

export type PdfSearchItem<TSource = unknown> = {
  kind: PdfSearchItemKind;
  pageNumber: number;
  rects?: PdfSearchRect[];
  source?: TSource;
  text: string;
};

export type PdfTextExtractionStrategy<TDocument, TItem extends PdfSearchItem = PdfSearchItem> = {
  extractPageItems(document: TDocument, pageNumber: number): MaybePromise<TItem[]>;
  pageCount(document: TDocument): MaybePromise<number>;
};

export type PdfSearchDocument<TItem extends PdfSearchItem = PdfSearchItem> = CompactSearchDocument<TItem>;
