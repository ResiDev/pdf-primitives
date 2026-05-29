export type CompactSearchDocument<TItem> = {
  boundaryIndexes: number[];
  items: TItem[];
  wholeDocCompact: string;
  wholeDocItemIndex: Array<number | undefined>;
};

export type CompactResolvedRange<TItem> = {
  itemIndexes: number[];
  items: TItem[];
};

export type CompactSearchDocumentBuilder<TItem> = {
  addBoundary(): void;
  addItem(item: TItem, text: string): void;
  build(): CompactSearchDocument<TItem>;
};

const COMPACT_DOCUMENT_BOUNDARY = '\0';

const LIGATURES: ReadonlyArray<readonly [RegExp, string]> = [
  [/\ufb03/g, 'ffi'],
  [/\ufb04/g, 'ffl'],
  [/\ufb01/g, 'fi'],
  [/\ufb02/g, 'fl'],
  [/\ufb00/g, 'ff'],
];

export const normalizeLigatures = (text: string): string => {
  let result = text;

  for (const [pattern, replacement] of LIGATURES) {
    result = result.replace(pattern, replacement);
  }

  return result;
};

export const compactText = (text: string): string =>
  normalizeLigatures(text)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

export const uniqueItemIndexesForCompactRange = (
  itemIndex: Array<number | undefined>,
  start: number,
  end: number
): number[] => {
  const seen = new Set<number>();

  for (let index = start; index < end; index += 1) {
    const item = itemIndex[index];
    if (item !== undefined) seen.add(item);
  }

  return Array.from(seen);
};

export const resolveCompactRange = <TItem>(
  items: TItem[],
  itemIndex: Array<number | undefined>,
  start: number,
  end: number
): CompactResolvedRange<TItem> => {
  const itemIndexes = uniqueItemIndexesForCompactRange(itemIndex, start, end);
  const resolvedItems: TItem[] = [];

  for (const index of itemIndexes) {
    const item = items[index];
    if (item !== undefined) resolvedItems.push(item);
  }

  return {
    itemIndexes,
    items: resolvedItems,
  };
};

export const resolveDocumentCompactRange = <TItem>(
  document: CompactSearchDocument<TItem>,
  start: number,
  end: number
): CompactResolvedRange<TItem> => resolveCompactRange(document.items, document.wholeDocItemIndex, start, end);

export const compactRangeCrossesBoundary = <TItem>(
  document: CompactSearchDocument<TItem>,
  start: number,
  end: number
): boolean => document.boundaryIndexes.some((boundaryIndex) => boundaryIndex >= start && boundaryIndex < end);

export const createCompactSearchDocumentBuilder = <TItem>(): CompactSearchDocumentBuilder<TItem> => {
  const boundaryIndexes: number[] = [];
  const items: TItem[] = [];
  let wholeDocCompact = '';
  const wholeDocItemIndex: Array<number | undefined> = [];

  const appendCompactText = (text: string, itemIndex: number | undefined) => {
    wholeDocCompact += text;

    for (let index = 0; index < text.length; index += 1) {
      wholeDocItemIndex.push(itemIndex);
    }
  };

  return {
    addBoundary() {
      boundaryIndexes.push(wholeDocCompact.length);
      appendCompactText(COMPACT_DOCUMENT_BOUNDARY, undefined);
    },
    addItem(item, text) {
      const itemIndex = items.length;
      const compactItem = compactText(text);

      items.push(item);
      appendCompactText(compactItem, itemIndex);
    },
    build() {
      return {
        boundaryIndexes,
        items,
        wholeDocCompact,
        wholeDocItemIndex,
      };
    },
  };
};
