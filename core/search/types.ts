import type { PdfSearchMatchType } from '../types';
import type { CompactExactSearchMatch, CompactInexactSearchMatch } from '../../search/compactSearch';
import type { InexactOptions } from '../../search/inexactMatch';
import type { PdfSearchItem } from '../../search/types';

export type PdfSearchStrategy = 'exact' | 'hybrid' | 'inexact';

export type PdfSearchOptions = {
  excerptRadius?: number;
  inexactOptions?: InexactOptions;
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
