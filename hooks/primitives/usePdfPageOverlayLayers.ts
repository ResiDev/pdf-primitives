import { useCallback, useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';

import type { PdfEventBusInstance, PdfPageOverlayLayer, PdfPageView, PdfRuntimeStatus } from '../../core/types';

const PAGE_OVERLAY_LAYER_CLASS_NAME = 'pdfPageOverlayLayer';
const PAGE_OVERLAY_LAYER_Z_INDEX = '20';

export function usePdfPageOverlayLayers({
  containerNode,
  eventBus,
  getPageView,
  status,
  pdfDocument,
  totalPages,
}: {
  containerNode: HTMLDivElement | null;
  eventBus: PdfEventBusInstance | null;
  getPageView(this: void, pageNumber: number): PdfPageView | null;
  status: PdfRuntimeStatus;
  pdfDocument: PDFDocumentProxy;
  totalPages: number;
}) {
  const [pageOverlayLayers, setPageOverlayLayers] = useState<PdfPageOverlayLayer[]>([]);
  const pageOverlayLayerCacheRef = useRef(new WeakMap<HTMLElement, HTMLElement>());

  const getPageOverlayLayer = useCallback(
    (pageNumber: number): HTMLElement | null => {
      const pageView = getPageView(pageNumber);
      if (!pageView) return null;

      const pageLayer = pageView.textLayer?.div ?? pageView.div;

      const cachedLayer = pageOverlayLayerCacheRef.current.get(pageLayer);
      if (cachedLayer?.isConnected) return cachedLayer;

      const existingLayer = pageLayer.querySelector<HTMLElement>(`:scope > .${PAGE_OVERLAY_LAYER_CLASS_NAME}`);
      if (existingLayer) {
        pageOverlayLayerCacheRef.current.set(pageLayer, existingLayer);
        return existingLayer;
      }

      if (!pageLayer.style.position) {
        pageLayer.style.position = pageLayer === pageView.div ? 'relative' : 'absolute';
      }

      const overlayLayer = pageLayer.ownerDocument.createElement('div');
      overlayLayer.className = PAGE_OVERLAY_LAYER_CLASS_NAME;
      Object.assign(overlayLayer.style, {
        inset: '0',
        pointerEvents: 'none',
        position: 'absolute',
        zIndex: PAGE_OVERLAY_LAYER_Z_INDEX,
      });

      pageLayer.appendChild(overlayLayer);
      pageOverlayLayerCacheRef.current.set(pageLayer, overlayLayer);

      return overlayLayer;
    },
    [getPageView]
  );

  const refreshPageOverlayLayers = useCallback(() => {
    const nextLayers: PdfPageOverlayLayer[] = [];

    for (let pageNumber = 1; pageNumber <= totalPages; pageNumber += 1) {
      const overlayLayer = getPageOverlayLayer(pageNumber);
      if (overlayLayer) {
        nextLayers.push({
          element: overlayLayer,
          pageNumber,
        });
      }
    }

    setPageOverlayLayers(nextLayers);
  }, [getPageOverlayLayer, totalPages]);

  useEffect(() => {
    pageOverlayLayerCacheRef.current = new WeakMap();
    setPageOverlayLayers([]);
  }, [pdfDocument]);

  useEffect(() => {
    if (!containerNode || !eventBus || status !== 'ready') return;

    let frameId: number | null = null;
    const scheduleRefresh = () => {
      if (frameId !== null) cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(refreshPageOverlayLayers);
    };
    const observer = new MutationObserver(scheduleRefresh);
    const retryTimeouts = [50, 150, 350, 750].map((delay) => setTimeout(refreshPageOverlayLayers, delay));

    refreshPageOverlayLayers();
    observer.observe(containerNode, { childList: true, subtree: true });
    eventBus.on('pagesinit', scheduleRefresh);
    eventBus.on('pagerendered', scheduleRefresh);
    eventBus.on('textlayerrendered', scheduleRefresh);
    eventBus.on('scalechanging', scheduleRefresh);

    return () => {
      if (frameId !== null) cancelAnimationFrame(frameId);
      retryTimeouts.forEach(clearTimeout);
      observer.disconnect();
      eventBus.off('pagesinit', scheduleRefresh);
      eventBus.off('pagerendered', scheduleRefresh);
      eventBus.off('textlayerrendered', scheduleRefresh);
      eventBus.off('scalechanging', scheduleRefresh);
    };
  }, [containerNode, eventBus, status, refreshPageOverlayLayers]);

  return {
    getPageOverlayLayer,
    pageOverlayLayers,
  };
}
