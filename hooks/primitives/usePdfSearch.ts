import { useCallback, useEffect, useMemo, useState } from 'react';

import { usePdfRuntime } from '../../core/PdfRuntimeContext';
import { usePdfPageNavigation } from './usePdfPageNavigation';
import type { PdfSearchPage, PdfSearchResult } from '../../core/types';

const DEFAULT_MAX_RESULTS = 30;
const EXCERPT_RADIUS = 90;

type TextContentItem = {
  hasEOL?: boolean;
  str?: string;
};

function normalizeText(text: string) {
  return text.replace(/\s+/g, ' ').trim();
}

function buildExcerpt(text: string, matchIndex: number, queryLength: number) {
  const start = Math.max(0, matchIndex - EXCERPT_RADIUS);
  const end = Math.min(text.length, matchIndex + queryLength + EXCERPT_RADIUS);
  const prefix = start > 0 ? '...' : '';
  const suffix = end < text.length ? '...' : '';
  return `${prefix}${text.slice(start, end)}${suffix}`;
}

async function extractPageText(pdfDocument: PdfSearchPageDocument, pageNumber: number): Promise<PdfSearchPage> {
  const page = await pdfDocument.getPage(pageNumber);
  const textContent = await page.getTextContent();
  const text = normalizeText(
    textContent.items
      .map((item) => {
        const textItem = item as TextContentItem;
        return textItem.hasEOL ? `${textItem.str ?? ''}\n` : (textItem.str ?? '');
      })
      .join(' ')
  );

  return {
    pageNumber,
    text,
  };
}

type PdfSearchPageDocument = ReturnType<typeof usePdfRuntime>['pdfDocument'];

type PdfSearchState =
  | {
      error: null;
      pages: [];
      results: [];
      selectedResultId: null;
      status: 'indexing';
    }
  | {
      error: Error;
      pages: [];
      results: [];
      selectedResultId: null;
      status: 'index-error';
    }
  | {
      error: null;
      pages: PdfSearchPage[];
      results: PdfSearchResult[];
      searchedQuery: string | null;
      selectedResultId: string | null;
      status: 'ready';
    };

const indexingState: PdfSearchState = {
  error: null,
  pages: [],
  results: [],
  selectedResultId: null,
  status: 'indexing',
};

export function usePdfSearch({ maxResults = DEFAULT_MAX_RESULTS }: { maxResults?: number } = {}) {
  const { pdfDocument, totalPages } = usePdfRuntime();
  const { goToPage } = usePdfPageNavigation();
  const [state, setState] = useState<PdfSearchState>(indexingState);

  useEffect(() => {
    let cancelled = false;

    async function indexDocument() {
      setState(indexingState);

      try {
        const nextPages: PdfSearchPage[] = [];
        for (let pageNumber = 1; pageNumber <= totalPages; pageNumber += 1) {
          nextPages.push(await extractPageText(pdfDocument, pageNumber));
        }

        if (!cancelled) {
          setState({
            error: null,
            pages: nextPages,
            results: [],
            searchedQuery: null,
            selectedResultId: null,
            status: 'ready',
          });
        }
      } catch (cause) {
        if (!cancelled) {
          setState({
            error: cause instanceof Error ? cause : new Error('Failed to index PDF text'),
            pages: [],
            results: [],
            selectedResultId: null,
            status: 'index-error',
          });
        }
      }
    }

    void indexDocument();

    return () => {
      cancelled = true;
    };
  }, [pdfDocument, totalPages]);

  const canSearch = state.status === 'ready';

  const runSearch = useCallback(
    (query: string) => {
      if (state.status !== 'ready') return;

      const normalizedQuery = normalizeText(query);
      if (!normalizedQuery) return;

      const lowerQuery = normalizedQuery.toLocaleLowerCase();
      const nextResults: PdfSearchResult[] = [];

      for (const page of state.pages) {
        const lowerText = page.text.toLocaleLowerCase();
        let matchIndex = lowerText.indexOf(lowerQuery);

        while (matchIndex !== -1 && nextResults.length < maxResults) {
          const id = `search-${page.pageNumber}-${matchIndex}`;
          nextResults.push({
            excerpt: buildExcerpt(page.text, matchIndex, normalizedQuery.length),
            id,
            matchIndex,
            pageNumber: page.pageNumber,
            query: normalizedQuery,
          });
          matchIndex = lowerText.indexOf(lowerQuery, matchIndex + lowerQuery.length);
        }

        if (nextResults.length >= maxResults) break;
      }

      setState({
        ...state,
        results: nextResults,
        searchedQuery: normalizedQuery,
        selectedResultId: nextResults[0]?.id ?? null,
      });

      if (nextResults[0]) {
        goToPage(nextResults[0].pageNumber);
      }
    },
    [goToPage, maxResults, state]
  );

  const selectResult = useCallback(
    (id: string) => {
      if (state.status !== 'ready') return;

      const result = state.results.find((item) => item.id === id);
      if (!result) return;

      setState({
        ...state,
        selectedResultId: id,
      });
      goToPage(result.pageNumber);
    },
    [goToPage, state]
  );

  const moveResult = useCallback(
    (direction: 1 | -1) => {
      if (state.status !== 'ready' || !state.results.length) return;

      const currentIndex = Math.max(
        state.results.findIndex((result) => result.id === state.selectedResultId),
        0
      );
      const nextIndex = (currentIndex + direction + state.results.length) % state.results.length;
      selectResult(state.results[nextIndex].id);
    },
    [selectResult, state]
  );

  const clearSearch = useCallback(() => {
    setState((current) => {
      if (current.status !== 'ready') return current;

      return {
        ...current,
        results: [],
        searchedQuery: null,
        selectedResultId: null,
      };
    });
  }, []);

  const selectedResult = useMemo(
    () =>
      state.status === 'ready' ? (state.results.find((result) => result.id === state.selectedResultId) ?? null) : null,
    [state]
  );

  return {
    canSearch,
    clearSearch,
    error: state.error,
    moveResult,
    results: state.results,
    runSearch,
    searchedQuery: state.status === 'ready' ? state.searchedQuery : null,
    selectedResult,
    selectedResultId: state.selectedResultId,
    selectResult,
    status: state.status,
  };
}
