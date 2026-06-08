import { useCallback, useEffect, useRef, useState } from 'react';

import { usePdfRuntime } from '../../core/PdfRuntimeContext';
import { createPdfSearchDocument } from '../../search/pdfSearchDocument';
import { pdfjsTextStrategy } from '../../search/pdfjsTextStrategy';
import type { PdfSearchDocument, PdfSearchItem } from '../../search/types';

type PdfSearchDocumentState =
  | {
      document: null;
      error: null;
      status: 'indexing';
    }
  | {
      document: PdfSearchDocument<PdfSearchItem>;
      error: null;
      status: 'ready';
    }
  | {
      document: null;
      error: Error;
      status: 'error';
    };

const initialState: PdfSearchDocumentState = {
  document: null,
  error: null,
  status: 'indexing',
};

/**
 * Builds the compact search index for the current PDF exactly once per document
 * (re-built only when the document itself changes). Returns the indexing status
 * for UI plus `whenReady()`, a promise that resolves with the finished document
 * so callers can await the index without racing the initial render.
 */
export function usePdfSearchDocument() {
  const { pdfDocument } = usePdfRuntime();
  const [state, setState] = useState<PdfSearchDocumentState>(initialState);
  const readyRef = useRef<Promise<PdfSearchDocument<PdfSearchItem> | null> | null>(null);

  useEffect(() => {
    let cancelled = false;
    setState(initialState);

    readyRef.current = createPdfSearchDocument(pdfDocument, pdfjsTextStrategy)
      .then((document) => {
        if (!cancelled) setState({ document, error: null, status: 'ready' });
        return document;
      })
      .catch((cause: unknown) => {
        const error = cause instanceof Error ? cause : new Error('Failed to index PDF text');
        if (!cancelled) setState({ document: null, error, status: 'error' });
        return null;
      });

    return () => {
      cancelled = true;
    };
  }, [pdfDocument]);

  const whenReady = useCallback(() => readyRef.current ?? Promise.resolve(null), []);

  return {
    document: state.document,
    error: state.error,
    status: state.status,
    whenReady,
  };
}
