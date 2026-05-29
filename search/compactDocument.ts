export type CompactSearchDocument<TItem> = {
  compactText: string;
  compactToItemIndex: number[];
  items: TItem[];
  pageBreakCompactIndexes: number[];
};

export type CompactResolvedRange<TItem> = {
  itemIndexes: number[];
  items: TItem[];
};

export type CompactSearchDocumentBuilder<TItem> = {
  addItem(item: TItem, text: string): void;
  addPageBreak(): void;
  build(): CompactSearchDocument<TItem>;
};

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
  itemIndex: number[],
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
  itemIndex: number[],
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
): CompactResolvedRange<TItem> => resolveCompactRange(document.items, document.compactToItemIndex, start, end);

export const compactRangePageBreakIndexes = <TItem>(
  document: CompactSearchDocument<TItem>,
  start: number,
  end: number
): number[] =>
  document.pageBreakCompactIndexes.filter((pageBreakIndex) => pageBreakIndex > start && pageBreakIndex < end);

export const compactRangePageBreakCount = <TItem>(
  document: CompactSearchDocument<TItem>,
  start: number,
  end: number
): number => compactRangePageBreakIndexes(document, start, end).length;

export const compactGapPageBreakCount = <TItem>(
  document: CompactSearchDocument<TItem>,
  fromEnd: number,
  toStart: number
): number =>
  document.pageBreakCompactIndexes.filter((pageBreakIndex) => pageBreakIndex >= fromEnd && pageBreakIndex <= toStart)
    .length;

export const createCompactSearchDocumentBuilder = <TItem>(): CompactSearchDocumentBuilder<TItem> => {
  let compactTextValue = '';
  const compactToItemIndex: number[] = [];
  const items: TItem[] = [];
  const pageBreakCompactIndexes: number[] = [];

  const appendCompactText = (text: string, itemIndex: number) => {
    compactTextValue += text;

    for (let index = 0; index < text.length; index += 1) {
      compactToItemIndex.push(itemIndex);
    }
  };

  return {
    addItem(item, text) {
      const itemIndex = items.length;
      const compactItem = compactText(text);

      items.push(item);
      appendCompactText(compactItem, itemIndex);
    },
    addPageBreak() {
      pageBreakCompactIndexes.push(compactTextValue.length);
    },
    build() {
      return {
        compactText: compactTextValue,
        compactToItemIndex,
        items,
        pageBreakCompactIndexes,
      };
    },
  };
};
