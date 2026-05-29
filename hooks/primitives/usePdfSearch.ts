import { useCallback, useEffect, useMemo, useState } from 'react';

import { pdfJsSearchStrategy } from '../../backend/pdfJsSearchBackend';
import type { PdfJsSearchItem } from '../../backend/types';
import { usePdfRuntime } from '../../core/PdfRuntimeContext';
import { normalizePdfSearchQuery, searchCompactPdfDocument } from '../../core/search/pdfSearch';
import type { PdfSearchOptions } from '../../core/search/types';
import { usePdfPageNavigation } from './usePdfPageNavigation';
import type { PdfSearchResult } from '../../core/types';
import { createPdfSearchDocument } from '../../search/pdfSearchDocument';
import type { PdfSearchDocument } from '../../search/types';

const DEFAULT_MAX_RESULTS = 30;

export type {
  PdfInexactSearchOptions,
  PdfSearchOptions,
  PdfSearchStrategy,
} from '../../core/search/types';

type PdfJsSearchDocument = PdfSearchDocument<PdfJsSearchItem>;

type PdfSearchState =
  | {
      error: null;
      searchDocument: null;
      results: [];
      selectedResultId: null;
      status: 'indexing';
    }
  | {
      error: Error;
      searchDocument: null;
      results: [];
      selectedResultId: null;
      status: 'index-error';
    }
  | {
      error: null;
      searchDocument: PdfJsSearchDocument;
      results: PdfSearchResult[];
      searchedQuery: string | null;
      selectedResultId: string | null;
      status: 'ready';
    };

const indexingState: PdfSearchState = {
  error: null,
  results: [],
  searchDocument: null,
  selectedResultId: null,
  status: 'indexing',
};

export function usePdfSearch({
  inexactOptions = {},
  maxResults = DEFAULT_MAX_RESULTS,
  strategy = 'exact',
}: PdfSearchOptions = {}) {
  const { pdfDocument } = usePdfRuntime();
  const { goToPage } = usePdfPageNavigation();
  const [state, setState] = useState<PdfSearchState>(indexingState);

  useEffect(() => {
    let cancelled = false;

    async function indexDocument() {
      setState(indexingState);

      try {
        const searchDocument = await createPdfSearchDocument(pdfDocument, pdfJsSearchStrategy);

        if (!cancelled) {
          setState({
            error: null,
            results: [],
            searchDocument,
            searchedQuery: null,
            selectedResultId: null,
            status: 'ready',
          });
        }
      } catch (cause) {
        if (!cancelled) {
          setState({
            error: cause instanceof Error ? cause : new Error('Failed to index PDF text'),
            results: [],
            searchDocument: null,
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
  }, [pdfDocument]);

  const canSearch = state.status === 'ready';

  const runSearch = useCallback(
    (query: string) => {
      if (state.status !== 'ready') return;

      const normalizedQuery = normalizePdfSearchQuery(query);
      if (!normalizedQuery) return;

      const nextResults = searchCompactPdfDocument(state.searchDocument, normalizedQuery, {
        inexactOptions,
        maxResults,
        strategy,
      });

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
    [goToPage, inexactOptions, maxResults, state, strategy]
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
