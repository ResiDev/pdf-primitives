import type { PdfSearchItem } from "../search/types";

export type PdfJsSearchDocument = {
  getPage(pageNumber: number): Promise<PdfJsSearchPage>;
  numPages: number;
};

export type PdfJsSearchPage = {
  getTextContent(): Promise<PdfJsTextContent>;
};

export type PdfJsTextContent = {
  items: PdfJsTextContentItem[];
};

export type PdfJsTextContentItem = {
  fontName?: string;
  hasEOL?: boolean;
  height?: number;
  str?: string;
  transform?: number[];
  width?: number;
  [key: string]: unknown;
};

export type PdfJsSearchItem = PdfSearchItem<PdfJsTextContentItem> & {
  hasEOL?: boolean;
  kind: "text-run";
  source: PdfJsTextContentItem;
};

export type PdfOxideWord = {
  fontName?: string;
  fontSize?: number;
  height: number;
  isBold?: boolean;
  text: string;
  width: number;
  x: number;
  y: number;
};

export type PdfOxideDocument = {
  extractWords(pageIndex: number): PdfOxideWord[];
  pageCount(): number;
};

export type OxideSearchItem = PdfSearchItem<PdfOxideWord> & {
  kind: "word";
  page: number;
  pageIndex: number;
  source: PdfOxideWord;
};
