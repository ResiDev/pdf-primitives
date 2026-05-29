import { useCallback, useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';

import { loadPdfDocument } from '../../core/loadPdfDocument';
import type { PdfDocumentFileSource } from '../../core/types';

type PdfDocumentLoaderState = {
  error: Error | null;
  fileName: string | null;
  isLoading: boolean;
  pdfDocument: PDFDocumentProxy | null;
};

const initialState: PdfDocumentLoaderState = {
  error: null,
  fileName: null,
  isLoading: false,
  pdfDocument: null,
};

export function usePdfDocumentLoader({
  onSourceChange,
  source,
}: {
  onSourceChange: (source: PdfDocumentFileSource | null) => void;
  source: PdfDocumentFileSource | null;
}) {
  const [state, setState] = useState<PdfDocumentLoaderState>(initialState);
  const loadRequestIdRef = useRef(0);
  const pdfDocumentRef = useRef<PDFDocumentProxy | null>(null);

  const replaceOwnedDocument = useCallback((nextDocument: PDFDocumentProxy | null) => {
    const previousDocument = pdfDocumentRef.current;
    pdfDocumentRef.current = nextDocument;

    if (previousDocument && previousDocument !== nextDocument) {
      void previousDocument.destroy();
    }
  }, []);

  const clear = useCallback(() => {
    loadRequestIdRef.current += 1;
    replaceOwnedDocument(null);
    setState(initialState);
    onSourceChange(null);
  }, [onSourceChange, replaceOwnedDocument]);

  const loadFile = useCallback(
    async (file: File) => {
      loadRequestIdRef.current += 1;
      replaceOwnedDocument(null);
      setState({
        error: null,
        fileName: file.name,
        isLoading: true,
        pdfDocument: null,
      });

      try {
        onSourceChange({
          bytes: new Uint8Array(await file.arrayBuffer()),
          fileName: file.name,
          lastModified: file.lastModified,
          mimeType: file.type,
          size: file.size,
        });
      } catch (caughtError) {
        setState({
          error: caughtError instanceof Error ? caughtError : new Error('Failed to read PDF'),
          fileName: file.name,
          isLoading: false,
          pdfDocument: null,
        });
      }
    },
    [onSourceChange, replaceOwnedDocument]
  );

  useEffect(() => {
    if (!source) {
      replaceOwnedDocument(null);
      setState(initialState);
      return;
    }

    const loadRequestId = loadRequestIdRef.current + 1;
    loadRequestIdRef.current = loadRequestId;
    setState({
      error: null,
      fileName: source.fileName,
      isLoading: true,
      pdfDocument: null,
    });

    void loadPdfDocument(source.bytes)
      .then((nextDocument) => {
        if (loadRequestIdRef.current !== loadRequestId) {
          void nextDocument.destroy();
          return;
        }

        replaceOwnedDocument(nextDocument);
        setState({
          error: null,
          fileName: source.fileName,
          isLoading: false,
          pdfDocument: nextDocument,
        });
      })
      .catch((caughtError: unknown) => {
        if (loadRequestIdRef.current !== loadRequestId) return;

        replaceOwnedDocument(null);
        setState({
          error: caughtError instanceof Error ? caughtError : new Error('Failed to load PDF'),
          fileName: source.fileName,
          isLoading: false,
          pdfDocument: null,
        });
      });

    return () => {
      loadRequestIdRef.current += 1;
      replaceOwnedDocument(null);
    };
  }, [replaceOwnedDocument, source]);

  return {
    ...state,
    clear,
    loadFile,
  };
}
