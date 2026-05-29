import { useCallback, useEffect, useRef, useState } from 'react';

import { usePdfRuntime } from '../../core/PdfRuntimeContext';
import type { PdfThumbnail } from '../../core/types';

const DEFAULT_THUMBNAIL_WIDTH = 180;
const DEFAULT_CACHE_SIZE = 120;
const DEFAULT_IMAGE_QUALITY = 0.78;
const MAX_CONCURRENT_RENDERS = 3;

export function usePdfThumbnails({
  cacheSize = DEFAULT_CACHE_SIZE,
  imageQuality = DEFAULT_IMAGE_QUALITY,
  thumbnailWidth = DEFAULT_THUMBNAIL_WIDTH,
}: {
  cacheSize?: number;
  imageQuality?: number;
  thumbnailWidth?: number;
} = {}) {
  const { pdfDocument, totalPages } = usePdfRuntime();
  const [thumbnails, setThumbnails] = useState<Map<number, PdfThumbnail>>(new Map());

  const activeRenderCountRef = useRef(0);
  const cacheOrderRef = useRef<number[]>([]);
  const loadedRef = useRef<Set<number>>(new Set());
  const loadingRef = useRef<Set<number>>(new Set());
  const processQueueRef = useRef<() => void>(() => {});
  const queueRef = useRef<number[]>([]);
  const thumbnailsRef = useRef(thumbnails);

  thumbnailsRef.current = thumbnails;

  const writeThumbnail = useCallback(
    (pageNumber: number, thumbnail: PdfThumbnail) => {
      setThumbnails((current) => {
        const next = new Map(current);
        next.set(pageNumber, thumbnail);

        if (thumbnail.dataUrl && !thumbnail.isLoading) {
          cacheOrderRef.current = cacheOrderRef.current.filter((item) => item !== pageNumber);
          cacheOrderRef.current.push(pageNumber);

          while (cacheOrderRef.current.length > cacheSize) {
            const evictedPage = cacheOrderRef.current.shift();
            if (evictedPage === undefined) break;
            next.delete(evictedPage);
            loadedRef.current.delete(evictedPage);
          }
        }

        return next;
      });
    },
    [cacheSize]
  );

  const renderThumbnail = useCallback(
    async (pageNumber: number) => {
      try {
        const page = await pdfDocument.getPage(pageNumber);
        const viewport = page.getViewport({ scale: 1 });
        const scaledViewport = page.getViewport({ scale: thumbnailWidth / viewport.width });
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');

        if (!context) {
          throw new Error('Could not create thumbnail canvas context');
        }

        canvas.width = scaledViewport.width;
        canvas.height = scaledViewport.height;

        await page.render({
          canvas,
          canvasContext: context,
          viewport: scaledViewport,
        }).promise;

        const dataUrl = canvas.toDataURL('image/jpeg', imageQuality);
        canvas.width = 0;
        canvas.height = 0;
        loadedRef.current.add(pageNumber);

        writeThumbnail(pageNumber, {
          dataUrl,
          isLoading: false,
          pageNumber,
        });
      } catch (cause) {
        writeThumbnail(pageNumber, {
          dataUrl: null,
          error: cause instanceof Error ? cause.message : 'Failed to load thumbnail',
          isLoading: false,
          pageNumber,
        });
      } finally {
        activeRenderCountRef.current -= 1;
        loadingRef.current.delete(pageNumber);
        processQueueRef.current();
      }
    },
    [imageQuality, pdfDocument, thumbnailWidth, writeThumbnail]
  );

  const processQueue = useCallback(() => {
    while (activeRenderCountRef.current < MAX_CONCURRENT_RENDERS && queueRef.current.length > 0) {
      const pageNumber = queueRef.current.shift();
      if (pageNumber === undefined) return;

      activeRenderCountRef.current += 1;
      void renderThumbnail(pageNumber);
    }
  }, [renderThumbnail]);

  processQueueRef.current = processQueue;

  const loadThumbnail = useCallback(
    (pageNumber: number) => {
      if (pageNumber < 1 || pageNumber > totalPages) return;
      if (loadedRef.current.has(pageNumber) || loadingRef.current.has(pageNumber)) return;
      if (queueRef.current.includes(pageNumber)) return;

      loadingRef.current.add(pageNumber);
      writeThumbnail(pageNumber, {
        dataUrl: null,
        isLoading: true,
        pageNumber,
      });
      queueRef.current.push(pageNumber);
      processQueue();
    },
    [processQueue, totalPages, writeThumbnail]
  );

  const getThumbnail = useCallback(
    (pageNumber: number): PdfThumbnail =>
      thumbnailsRef.current.get(pageNumber) ?? {
        dataUrl: null,
        isLoading: false,
        pageNumber,
      },
    []
  );

  const clearCache = useCallback(() => {
    cacheOrderRef.current = [];
    loadedRef.current.clear();
    loadingRef.current.clear();
    queueRef.current = [];
    setThumbnails(new Map());
  }, []);

  useEffect(() => {
    clearCache();
  }, [clearCache, pdfDocument]);

  return {
    clearCache,
    getThumbnail,
    loadThumbnail,
    thumbnails,
    totalPages,
  };
}
