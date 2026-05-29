import {
  compactRangeCrossesBoundary,
  compactText,
  resolveDocumentCompactRange,
  type CompactResolvedRange,
  type CompactSearchDocument,
} from './compactDocument';
import { findExactMatches, type ExactMatch, type ExactMatchOptions } from './exactMatch';
import { findInexactMatches, type InexactMatch, type InexactOptions } from './inexactMatch';

export type CompactExactSearchMatch<TItem> = ExactMatch &
  CompactResolvedRange<TItem> & {
    compactQuery: string;
    query: string;
  };

export type CompactInexactSearchMatch<TItem> = InexactMatch &
  CompactResolvedRange<TItem> & {
    compactEnd: number;
    compactStart: number;
    compactWords: string[];
    droppedCompactWords: string[];
    matchedCompactWords: string[];
    query: string;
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

  return findExactMatches(document.wholeDocCompact, compactQuery, options).flatMap((match) => {
    if (compactRangeCrossesBoundary(document, match.start, match.end)) return [];

    const resolved = resolveDocumentCompactRange(document, match.start, match.end);
    return [{
      ...match,
      ...resolved,
      compactQuery,
      query,
    }];
  });
};

export const findCompactInexactMatches = <TItem>(
  document: CompactSearchDocument<TItem>,
  query: string,
  options: InexactOptions = {}
): CompactInexactSearchMatch<TItem>[] => {
  const compactQuery = compactQueryToWords(query);
  if (!compactQuery) return [];

  return findInexactMatches(document.wholeDocCompact, compactQuery, options).flatMap((match) => {
    if (compactRangeCrossesBoundary(document, match.start, match.end)) return [];

    const resolved = resolveDocumentCompactRange(document, match.start, match.end);
    return [{
      ...match,
      ...resolved,
      compactEnd: match.end,
      compactStart: match.start,
      compactWords: match.queryWords,
      droppedCompactWords: match.droppedQueryWords,
      matchedCompactWords: match.matchedQueryWords,
      query,
    }];
  });
};
