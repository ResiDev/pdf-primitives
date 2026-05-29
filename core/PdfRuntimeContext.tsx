import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';

import type {
  PdfEventBusInstance,
  PdfLinkServiceInstance,
  PdfPageView,
  PdfRuntimeContextValue,
  PdfRuntimeStatus,
  PdfScaleValue,
  PdfViewerInstance,
  PdfViewerModule,
} from './types';

import 'pdfjs-dist/web/pdf_viewer.css';

const DEFAULT_SCALE_VALUE: PdfScaleValue = 'auto';

const PdfRuntimeContext = createContext<PdfRuntimeContextValue | null>(null);

export function PdfRuntimeProvider({
  children,
  initialScaleValue = DEFAULT_SCALE_VALUE,
  pdfDocument,
}: {
  children: ReactNode;
  initialScaleValue?: PdfScaleValue;
  pdfDocument: PDFDocumentProxy;
}) {
  const [error, setError] = useState<Error | null>(null);
  const [containerNode, setContainerNodeState] = useState<HTMLDivElement | null>(null);
  const [eventBus, setEventBus] = useState<PdfEventBusInstance | null>(null);
  const [linkService, setLinkService] = useState<PdfLinkServiceInstance | null>(null);
  const [pdfViewerModule, setPdfViewerModule] = useState<PdfViewerModule | null>(null);
  const [scaleValue, setScaleValue] = useState<PdfScaleValue>(initialScaleValue);
  const [status, setStatus] = useState<PdfRuntimeStatus>('loading-module');
  const [viewer, setViewer] = useState<PdfViewerInstance | null>(null);

  const viewerRef = useRef<PdfViewerInstance | null>(null);

  const setContainerNode = useCallback((node: HTMLDivElement | null) => {
    setContainerNodeState(node);
  }, []);

  useEffect(() => {
    let isMounted = true;

    setStatus('loading-module');
    setError(null);

    void import('pdfjs-dist/web/pdf_viewer.mjs')
      .then((pdfjs) => {
        if (!isMounted) return;
        setPdfViewerModule({
          EventBus: pdfjs.EventBus,
          PDFLinkService: pdfjs.PDFLinkService,
          PDFViewer: pdfjs.PDFViewer,
        });
      })
      .catch((caughtError: unknown) => {
        if (!isMounted) return;
        setError(caughtError instanceof Error ? caughtError : new Error('Failed to load pdf.js viewer module'));
        setStatus('error');
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useLayoutEffect(() => {
    if (!pdfViewerModule) return;

    if (!containerNode) {
      setStatus('waiting-for-container');
      return;
    }

    setStatus('initializing-viewer');
    setError(null);

    const { EventBus, PDFLinkService, PDFViewer } = pdfViewerModule;

    try {
      const nextEventBus = eventBus || new EventBus();
      const nextLinkService =
        linkService ||
        new PDFLinkService({
          eventBus: nextEventBus,
          externalLinkTarget: 2,
        });
      const nextViewer =
        viewerRef.current ||
        new PDFViewer({
          container: containerNode,
          eventBus: nextEventBus,
          linkService: nextLinkService,
          removePageBorders: true,
          textLayerMode: 2,
        });

      viewerRef.current = nextViewer;
      nextViewer.setDocument(pdfDocument);
      nextLinkService.setDocument(pdfDocument);
      nextLinkService.setViewer(nextViewer);
      setEventBus(nextEventBus);
      setLinkService(nextLinkService);
      setViewer(nextViewer);
      setStatus('ready');
    } catch (caughtError) {
      setError(caughtError instanceof Error ? caughtError : new Error('Failed to initialize PDF viewer'));
      setStatus('error');
    }
  }, [containerNode, eventBus, linkService, pdfDocument, pdfViewerModule]);

  useLayoutEffect(() => {
    if (!viewerRef.current) return;
    viewerRef.current.currentScaleValue = scaleValue.toString();
  }, [scaleValue]);

  useEffect(() => {
    return () => {
      viewerRef.current?.cleanup();
    };
  }, []);

  const getPageView = useCallback((pageNumber: number): PdfPageView | null => {
    const pageView = viewerRef.current?.getPageView(pageNumber - 1) as PdfPageView | undefined;
    return pageView ?? null;
  }, []);

  const value = useMemo<PdfRuntimeContextValue>(
    () => ({
      containerNode,
      error,
      eventBus,
      getPageView,
      linkService,
      pdfDocument,
      scaleValue,
      setContainerNode,
      setScaleValue,
      status,
      totalPages: pdfDocument.numPages,
      viewer,
    }),
    [
      containerNode,
      error,
      eventBus,
      getPageView,
      linkService,
      pdfDocument,
      scaleValue,
      setContainerNode,
      status,
      viewer,
    ]
  );

  return <PdfRuntimeContext.Provider value={value}>{children}</PdfRuntimeContext.Provider>;
}

export function usePdfRuntime() {
  const context = useContext(PdfRuntimeContext);
  if (!context) {
    throw new Error('usePdfRuntime must be used within PdfRuntimeProvider');
  }

  return context;
}
