import type { PdfSearchMatchType } from '../types';
import type {
  CompactExactSearchMatch,
  CompactInexactOptions,
  CompactInexactSearchMatch,
} from '../../search/compactSearch';
import type { PdfSearchItem } from '../../search/types';

export type PdfSearchStrategy = 'exact' | 'hybrid' | 'inexact';

export type PdfInexactSearchOptions = Omit<CompactInexactOptions, 'gapChars' | 'spanChars'>;

export type PdfSearchOptions = {
  excerptRadius?: number;
  inexactOptions?: PdfInexactSearchOptions;
  maxResults?: number;
  strategy?: PdfSearchStrategy;
};

export type MatchedCompactPdfSearchResult<TItem extends PdfSearchItem> =
  | {
      match: CompactExactSearchMatch<TItem>;
      matchType: Extract<PdfSearchMatchType, 'exact'>;
    }
  | {
      match: CompactInexactSearchMatch<TItem>;
      matchType: Extract<PdfSearchMatchType, 'inexact'>;
    };
