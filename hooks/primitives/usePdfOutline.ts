import { useCallback, useEffect, useMemo, useState } from 'react';

import { usePdfRuntime } from '../../core/PdfRuntimeContext';
import { usePdfPageNavigation } from './usePdfPageNavigation';
import type { PdfOutlineItem } from '../../core/types';

type RawOutlineItem = {
  bold: boolean;
  dest: string | unknown[] | null;
  italic: boolean;
  items?: RawOutlineItem[];
  title: string;
};

async function resolveOutlineItems({
  items,
  level,
  path = [],
  pdfDocument,
}: {
  items: RawOutlineItem[];
  level: number;
  path?: number[];
  pdfDocument: ReturnType<typeof usePdfRuntime>['pdfDocument'];
}): Promise<PdfOutlineItem[]> {
  const resolvedItems: PdfOutlineItem[] = [];

  for (const [index, item] of items.entries()) {
    const itemPath = [...path, index];
    let pageNumber = 1;

    if (item.dest) {
      try {
        const destination = typeof item.dest === 'string' ? await pdfDocument.getDestination(item.dest) : item.dest;
        if (destination && Array.isArray(destination) && destination[0]) {
          pageNumber = (await pdfDocument.getPageIndex(destination[0])) + 1;
        }
      } catch {
        pageNumber = 1;
      }
    }

    resolvedItems.push({
      bold: item.bold,
      children: item.items?.length
        ? await resolveOutlineItems({
            items: item.items,
            level: level + 1,
            path: itemPath,
            pdfDocument,
          })
        : [],
      dest: item.dest,
      id: `outline-${itemPath.join('-')}`,
      italic: item.italic,
      level,
      pageNumber,
      title: item.title,
    });
  }

  return resolvedItems;
}

function flattenOutline(items: PdfOutlineItem[]): PdfOutlineItem[] {
  return items.flatMap((item) => [item, ...flattenOutline(item.children)]);
}

export function usePdfOutline() {
  const { pdfDocument } = usePdfRuntime();
  const { goToPage } = usePdfPageNavigation();
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [outline, setOutline] = useState<PdfOutlineItem[]>([]);

  useEffect(() => {
    let cancelled = false;

    async function loadOutline() {
      setError(null);
      setIsLoading(true);

      try {
        const rawOutline = (await pdfDocument.getOutline()) as RawOutlineItem[] | null;
        const nextOutline = rawOutline?.length
          ? await resolveOutlineItems({
              items: rawOutline,
              level: 0,
              pdfDocument,
            })
          : [];

        if (!cancelled) {
          setOutline(nextOutline);
        }
      } catch (cause) {
        if (!cancelled) {
          setError(cause instanceof Error ? cause : new Error('Failed to load PDF outline'));
          setOutline([]);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadOutline();

    return () => {
      cancelled = true;
    };
  }, [pdfDocument]);

  const flatOutline = useMemo(() => flattenOutline(outline), [outline]);
  const goToOutlineItem = useCallback((item: PdfOutlineItem) => goToPage(item.pageNumber), [goToPage]);

  return {
    error,
    flatOutline,
    goToOutlineItem,
    hasOutline: outline.length > 0,
    isLoading,
    outline,
  };
}
