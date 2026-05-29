import {
  compactGapPageBreakCount,
  compactRangePageBreakCount,
  compactRangePageBreakIndexes,
  compactText,
  resolveDocumentCompactRange,
  type CompactResolvedRange,
  type CompactSearchDocument,
} from './compactDocument';
import { findExactMatches, type ExactMatch, type ExactMatchOptions } from './exactMatch';
import { findInexactMatches, type InexactMatch, type InexactOptions } from './inexactMatch';

const DEFAULT_PAGE_BREAK_GAP_CHARS = 120;

export type CompactExactSearchMatch<TItem> = ExactMatch &
  CompactResolvedRange<TItem> & {
    compactQuery: string;
    pageBreakIndexes: number[];
    query: string;
  };

export type CompactInexactSearchMatch<TItem> = InexactMatch &
  CompactResolvedRange<TItem> & {
    compactEnd: number;
    compactStart: number;
    compactWords: string[];
    droppedCompactWords: string[];
    matchedCompactWords: string[];
    pageBreakIndexes: number[];
    query: string;
  };

export type CompactInexactOptions = InexactOptions & {
  pageBreakGapChars?: number;
};

export const compactQueryToWords = (query: string): string =>
  query
    .split(/\s+/)
    .map((word) => compactText(word))
    .filter(Boolean)
    .join(' ');

export const findCompactExactMatches = <TItem>(
  document: CompactSearchDocument<TItem>,
  query: string,
  options: ExactMatchOptions = {}
): CompactExactSearchMatch<TItem>[] => {
  const compactQuery = compactText(query);
  if (!compactQuery) return [];

  return findExactMatches(document.compactText, compactQuery, options).map((match) => {
    const resolved = resolveDocumentCompactRange(document, match.start, match.end);
    return {
      ...match,
      ...resolved,
      compactQuery,
      pageBreakIndexes: compactRangePageBreakIndexes(document, match.start, match.end),
      query,
    };
  });
};

export const findCompactInexactMatches = <TItem>(
  document: CompactSearchDocument<TItem>,
  query: string,
  options: CompactInexactOptions = {}
): CompactInexactSearchMatch<TItem>[] => {
  const compactQuery = compactQueryToWords(query);
  if (!compactQuery) return [];

  const { pageBreakGapChars = DEFAULT_PAGE_BREAK_GAP_CHARS, ...inexactOptions } = options;
  const gapChars = (fromEnd: number, toStart: number) =>
    toStart - fromEnd + compactGapPageBreakCount(document, fromEnd, toStart) * pageBreakGapChars;
  const spanChars = (start: number, end: number) =>
    end - start + compactRangePageBreakCount(document, start, end) * pageBreakGapChars;

  return findInexactMatches(document.compactText, compactQuery, {
    ...inexactOptions,
    gapChars,
    spanChars,
  }).map((match) => {
    const resolved = resolveDocumentCompactRange(document, match.start, match.end);
    return {
      ...match,
      ...resolved,
      compactEnd: match.end,
      compactStart: match.start,
      compactWords: match.queryWords,
      droppedCompactWords: match.droppedQueryWords,
      matchedCompactWords: match.matchedQueryWords,
      pageBreakIndexes: compactRangePageBreakIndexes(document, match.start, match.end),
      query,
    };
  });
};
