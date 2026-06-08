import type { PdfTextSelectionCapture } from './types';

export type PdfSidePanel = 'contents' | 'thumbnails';

export type PendingPdfSelection = {
  anchor: PdfTextSelectionCapture['focusAnchor'];
  capture: PdfTextSelectionCapture;
  text: string;
  wordCount: number;
};
