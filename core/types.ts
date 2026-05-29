import type { RefCallback } from 'react';
import type { PDFDocumentProxy, PageViewport } from 'pdfjs-dist';
import type {
  EventBus as TEventBus,
  PDFLinkService as TPDFLinkService,
  PDFViewer as TPDFViewer,
} from 'pdfjs-dist/web/pdf_viewer.mjs';

export type PdfViewerInstance = InstanceType<typeof TPDFViewer>;
export type PdfEventBusInstance = InstanceType<typeof TEventBus>;
export type PdfLinkServiceInstance = InstanceType<typeof TPDFLinkService>;

export type PdfViewerModule = {
  EventBus: typeof TEventBus;
  PDFLinkService: typeof TPDFLinkService;
  PDFViewer: typeof TPDFViewer;
};

export type PdfScaleValue = 'page-actual' | 'page-width' | 'page-height' | 'page-fit' | 'auto' | number;

export type PdfDocumentFileSource = {
  bytes: Uint8Array;
  fileName: string;
  lastModified: number;
  mimeType: string;
  size: number;
};

export type PdfRuntimeStatus = 'loading-module' | 'waiting-for-container' | 'initializing-viewer' | 'ready' | 'error';

export type PdfRuntimeContextValue = {
  containerNode: HTMLDivElement | null;
  error: Error | null;
  eventBus: PdfEventBusInstance | null;
  getPageView(this: void, pageNumber: number): PdfPageView | null;
  linkService: PdfLinkServiceInstance | null;
  pdfDocument: PDFDocumentProxy;
  scaleValue: PdfScaleValue;
  setContainerNode: RefCallback<HTMLDivElement>;
  setScaleValue(this: void, scaleValue: PdfScaleValue): void;
  status: PdfRuntimeStatus;
  totalPages: number;
  viewer: PdfViewerInstance | null;
};

export type PdfPageView = {
  canvas?: HTMLCanvasElement;
  div: HTMLDivElement;
  textLayer?: {
    div: HTMLElement;
  };
  viewport: PageViewport;
};

export type PdfPageOverlayLayer = {
  element: HTMLElement;
  pageNumber: number;
};

export type LTWH = {
  left: number;
  top: number;
  width: number;
  height: number;
};

export type LTWHP = LTWH & {
  pageNumber: number;
};

export type PageRelativeRect = {
  height: number;
  pageNumber: number;
  width: number;
  x1: number;
  x2: number;
  y1: number;
  y2: number;
};

export type ViewportPosition = {
  boundingRect: LTWHP;
  rects: LTWHP[];
};

export type PageRelativePosition = {
  boundingRect: PageRelativeRect;
  rects: PageRelativeRect[];
  usePdfCoordinates?: boolean;
};

export type PdfTextSelection = {
  content: {
    text: string;
  };
  position: PageRelativePosition;
};

export type PdfTextSelectionDirection = 'forward' | 'backward';

export type PdfTextSelectionFocusAnchor = {
  bottom: number;
  top: number;
  x: number;
};

export type PdfOutlineItem = {
  bold: boolean;
  children: PdfOutlineItem[];
  dest: string | unknown[] | null;
  id: string;
  italic: boolean;
  level: number;
  pageNumber: number;
  title: string;
};

export type PdfTextSelectionCapture = {
  direction: PdfTextSelectionDirection;
  focusAnchor: PdfTextSelectionFocusAnchor;
  pageNumbers: number[];
  selection: PdfTextSelection;
  viewportPosition: ViewportPosition;
};

export type PdfThumbnail = {
  dataUrl: string | null;
  error?: string;
  isLoading: boolean;
  pageNumber: number;
};

export type PdfSearchPage = {
  pageNumber: number;
  text: string;
};

export type PdfSearchMatchType = 'exact' | 'inexact';

export type PdfSearchResultRect = {
  height: number;
  pageNumber: number;
  width: number;
  x: number;
  y: number;
};

export type PdfSearchResultPage = {
  pageNumber: number;
  rects: PdfSearchResultRect[];
};

export type PdfSearchResultBase = {
  compactEnd: number;
  compactStart: number;
  excerpt: string;
  id: string;
  itemIndexes: number[];
  matchIndex: number;
  pageBreakIndexes: number[];
  pageNumber: number;
  pageNumbers: number[];
  pages: PdfSearchResultPage[];
  query: string;
  rects: PdfSearchResultRect[];
};

export type PdfSearchResult =
  | (PdfSearchResultBase & {
      matchType: Extract<PdfSearchMatchType, 'exact'>;
      score?: never;
    })
  | (PdfSearchResultBase & {
      matchType: Extract<PdfSearchMatchType, 'inexact'>;
      score: number;
    });

export type PdfPageIntersection = {
  intersectionRatio: number;
  pageNumber: number;
  top: number;
};

export type PdfDocumentMetadata = {
  author: string | null;
  creationDate: string | null;
  creator: string | null;
  error: Error | null;
  fingerprint: string | null;
  info: Record<string, unknown> | null;
  isLoading: boolean;
  keywords: string | null;
  metadata: Record<string, string> | null;
  modificationDate: string | null;
  producer: string | null;
  subject: string | null;
  title: string | null;
};

export type PdfAnchor = {
  id: string;
  position: PageRelativePosition;
  text?: string;
};

export type PdfViewportAnchor = Omit<PdfAnchor, 'position'> & {
  isActive: boolean;
  position: ViewportPosition;
};

export type PdfHighlightColor = 'yellow' | 'green' | 'blue' | 'pink';

export type PdfHighlight = {
  anchor: PdfAnchor;
  color: PdfHighlightColor;
  id: string;
};

export type PdfViewportHighlight = Omit<PdfHighlight, 'anchor'> & {
  anchor: PdfViewportAnchor;
};

export type PdfTip = {
  anchor: PdfAnchor;
  body: string;
  id: string;
};

export type PdfViewportTip = Omit<PdfTip, 'anchor'> & {
  anchor: PdfViewportAnchor;
};
