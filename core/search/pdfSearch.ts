import type { PdfSearchResult } from '../types';
import {
  findCompactExactMatches,
  findCompactInexactMatches,
} from '../../search/compactSearch';
import type { InexactOptions } from '../../search/inexactMatch';
import type { PdfSearchDocument, PdfSearchItem } from '../../search/types';
import type { MatchedCompactPdfSearchResult, PdfSearchOptions, PdfSearchStrategy } from './types';

const DEFAULT_EXCERPT_RADIUS = 90;

export function normalizePdfSearchQuery(text: string) {
  return text.replace(/\s+/g, ' ').trim();
}

function normalizeExcerptText(text: string) {
  return text.replace(/\s+/g, ' ').trim();
}

export function buildPdfSearchExcerpt<TItem extends PdfSearchItem>(
  searchDocument: PdfSearchDocument<TItem>,
  itemIndexes: number[],
  excerptRadius = DEFAULT_EXCERPT_RADIUS
) {
  const firstMatchItemIndex = itemIndexes[0] ?? 0;
  const lastMatchItemIndex = itemIndexes[itemIndexes.length - 1] ?? firstMatchItemIndex;
  const matchPageNumber = searchDocument.items[firstMatchItemIndex]?.pageNumber;
  let startItemIndex = firstMatchItemIndex;
  let endItemIndex = lastMatchItemIndex;
  let prefixChars = 0;
  let suffixChars = 0;

  while (startItemIndex > 0 && prefixChars < excerptRadius) {
    const previousItem = searchDocument.items[startItemIndex - 1];
    if (previousItem.pageNumber !== matchPageNumber) break;

    startItemIndex -= 1;
    prefixChars += previousItem.text.length;
  }

  while (endItemIndex < searchDocument.items.length - 1 && suffixChars < excerptRadius) {
    const nextItem = searchDocument.items[endItemIndex + 1];
    if (nextItem.pageNumber !== matchPageNumber) break;

    endItemIndex += 1;
    suffixChars += nextItem.text.length;
  }

  const excerpt = normalizeExcerptText(
    searchDocument.items
      .slice(startItemIndex, endItemIndex + 1)
      .map((item) => item.text)
      .join(' ')
  );
  const prefix = startItemIndex > 0 ? '...' : '';
  const suffix = endItemIndex < searchDocument.items.length - 1 ? '...' : '';

  return `${prefix}${excerpt}${suffix}`;
}

function runCompactPdfSearch<TItem extends PdfSearchItem>(
  searchDocument: PdfSearchDocument<TItem>,
  query: string,
  strategy: PdfSearchStrategy,
  maxResults: number,
  inexactOptions: InexactOptions
): MatchedCompactPdfSearchResult<TItem>[] {
  if (strategy === 'exact' || strategy === 'hybrid') {
    const exactMatches = findCompactExactMatches(searchDocument, query, { limit: maxResults }).map((match) => ({
      match,
      matchType: 'exact' as const,
    }));

    if (strategy === 'exact' || exactMatches.length > 0) return exactMatches;
  }

  return findCompactInexactMatches(searchDocument, query, {
    ...inexactOptions,
    limit: maxResults,
  }).map((match) => ({
    match,
    matchType: 'inexact' as const,
  }));
}

function toPdfSearchResult<TItem extends PdfSearchItem>(
  searchDocument: PdfSearchDocument<TItem>,
  result: MatchedCompactPdfSearchResult<TItem>,
  resultIndex: number,
  excerptRadius: number
): PdfSearchResult {
  const { match, matchType } = result;
  const compactStart = 'compactStart' in match ? match.compactStart : match.start;
  const compactEnd = 'compactEnd' in match ? match.compactEnd : match.end;
  const pageNumber = match.items[0]?.pageNumber ?? 1;

  return {
    compactEnd,
    compactStart,
    excerpt: buildPdfSearchExcerpt(searchDocument, match.itemIndexes, excerptRadius),
    id: `search-${matchType}-${pageNumber}-${compactStart}-${resultIndex}`,
    matchIndex: compactStart,
    matchType,
    itemIndexes: match.itemIndexes,
    pageNumber,
    query: match.query,
    score: 'score' in match ? match.score : undefined,
  };
}

export function searchCompactPdfDocument<TItem extends PdfSearchItem>(
  searchDocument: PdfSearchDocument<TItem>,
  query: string,
  {
    excerptRadius = DEFAULT_EXCERPT_RADIUS,
    inexactOptions = {},
    maxResults = 30,
    strategy = 'exact',
  }: PdfSearchOptions = {}
): PdfSearchResult[] {
  const normalizedQuery = normalizePdfSearchQuery(query);
  if (!normalizedQuery) return [];

  return runCompactPdfSearch(searchDocument, normalizedQuery, strategy, maxResults, inexactOptions).map((result, index) =>
    toPdfSearchResult(searchDocument, result, index, excerptRadius)
  );
}
