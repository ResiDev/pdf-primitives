import type { PdfSearchResult, PdfSearchResultBase, PdfSearchResultPage, PdfSearchResultRect } from '../types';
import { findCompactExactMatches, findCompactInexactMatches } from '../../search/compactSearch';
import type { PdfSearchDocument, PdfSearchItem } from '../../search/types';
import type {
  MatchedCompactPdfSearchResult,
  PdfInexactSearchOptions,
  PdfSearchOptions,
  PdfSearchStrategy,
} from './types';

const DEFAULT_EXCERPT_RADIUS = 90;

export function normalizePdfSearchQuery(text: string) {
  return text.replace(/\s+/g, ' ').trim();
}

function normalizeExcerptText(text: string) {
  return text.replace(/\s+/g, ' ').trim();
}

function uniquePageNumbers<TItem extends PdfSearchItem>(items: TItem[]) {
  const pageNumbers: number[] = [];
  const seen = new Set<number>();

  for (const item of items) {
    if (seen.has(item.pageNumber)) continue;
    seen.add(item.pageNumber);
    pageNumbers.push(item.pageNumber);
  }

  return pageNumbers;
}

function getPdfSearchResultPages<TItem extends PdfSearchItem>(items: TItem[]): PdfSearchResultPage[] {
  const pages = new Map<number, PdfSearchResultRect[]>();

  for (const item of items) {
    const pageRects = pages.get(item.pageNumber) ?? [];
    for (const rect of item.rects ?? []) {
      pageRects.push({
        ...rect,
        pageNumber: item.pageNumber,
      });
    }
    pages.set(item.pageNumber, pageRects);
  }

  return Array.from(pages, ([pageNumber, rects]) => ({
    pageNumber,
    rects,
  }));
}

export function buildPdfSearchExcerpt<TItem extends PdfSearchItem>(
  searchDocument: PdfSearchDocument<TItem>,
  itemIndexes: number[],
  excerptRadius = DEFAULT_EXCERPT_RADIUS
) {
  const firstMatchItemIndex = itemIndexes[0] ?? 0;
  const lastMatchItemIndex = itemIndexes[itemIndexes.length - 1] ?? firstMatchItemIndex;
  const firstMatchPageNumber = searchDocument.items[firstMatchItemIndex]?.pageNumber;
  const lastMatchPageNumber = searchDocument.items[lastMatchItemIndex]?.pageNumber ?? firstMatchPageNumber;
  let startItemIndex = firstMatchItemIndex;
  let endItemIndex = lastMatchItemIndex;
  let prefixChars = 0;
  let suffixChars = 0;

  while (startItemIndex > 0 && prefixChars < excerptRadius) {
    const previousItem = searchDocument.items[startItemIndex - 1];
    if (previousItem.pageNumber !== firstMatchPageNumber) break;

    startItemIndex -= 1;
    prefixChars += previousItem.text.length;
  }

  while (endItemIndex < searchDocument.items.length - 1 && suffixChars < excerptRadius) {
    const nextItem = searchDocument.items[endItemIndex + 1];
    if (nextItem.pageNumber !== lastMatchPageNumber) break;

    endItemIndex += 1;
    suffixChars += nextItem.text.length;
  }

  const excerptParts: string[] = [];
  let previousPageNumber: number | null = null;

  for (const item of searchDocument.items.slice(startItemIndex, endItemIndex + 1)) {
    if (previousPageNumber !== null && item.pageNumber !== previousPageNumber) {
      excerptParts.push('...');
    }

    excerptParts.push(item.text);
    previousPageNumber = item.pageNumber;
  }

  const excerpt = normalizeExcerptText(excerptParts.join(' '));
  const prefix = startItemIndex > 0 ? '...' : '';
  const suffix = endItemIndex < searchDocument.items.length - 1 ? '...' : '';

  return `${prefix}${excerpt}${suffix}`;
}

function runCompactPdfSearch<TItem extends PdfSearchItem>(
  searchDocument: PdfSearchDocument<TItem>,
  query: string,
  strategy: PdfSearchStrategy,
  maxResults: number,
  inexactOptions: PdfInexactSearchOptions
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
  const pageNumbers = uniquePageNumbers(match.items);
  const pageNumber = pageNumbers[0] ?? 1;
  const pages = getPdfSearchResultPages(match.items);
  const baseResult: PdfSearchResultBase = {
    compactEnd,
    compactStart,
    excerpt: buildPdfSearchExcerpt(searchDocument, match.itemIndexes, excerptRadius),
    id: `search-${matchType}-${pageNumber}-${compactStart}-${resultIndex}`,
    itemIndexes: match.itemIndexes,
    matchIndex: compactStart,
    pageBreakIndexes: match.pageBreakIndexes,
    pageNumber,
    pageNumbers,
    pages,
    query: match.query,
    rects: pages.flatMap((page) => page.rects),
  };

  if (matchType === 'exact') {
    return {
      ...baseResult,
      matchType,
    };
  }

  return {
    ...baseResult,
    matchType,
    score: match.score,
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
