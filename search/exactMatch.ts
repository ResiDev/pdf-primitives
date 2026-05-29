export type ExactMatch = {
  end: number;
  start: number;
};

export type ExactMatchOptions = {
  limit?: number;
};

export const findExactMatches = (document: string, query: string, options: ExactMatchOptions = {}): ExactMatch[] => {
  if (!query) return [];

  const matches: ExactMatch[] = [];
  const limit = options.limit ?? Number.POSITIVE_INFINITY;
  let start = document.indexOf(query);

  while (start !== -1 && matches.length < limit) {
    const end = start + query.length;
    matches.push({
      end,
      start,
    });

    start = document.indexOf(query, start + 1);
  }

  return matches;
};
