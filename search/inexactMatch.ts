export type InexactMatch = {
  droppedQueryWords: string[];
  end: number;
  matchedQueryWords: string[];
  query: string;
  queryWords: string[];
  score: number;
  start: number;
};

export type InexactOptions = {
  limit?: number;
  maxGapChars?: number;
  maxSeedWords?: number;
  minMatchedWords?: number;
};

type Candidate = {
  compactEnd: number;
  compactStart: number;
  matchedWordIndexes: number[];
};

const DEFAULT_MAX_GAP_CHARS = 1_200;
const DEFAULT_MIN_MATCHED_WORDS = 3;
const DEFAULT_MAX_SEED_WORDS = 6;
const DEFAULT_LIMIT = 5;

const getQueryWords = (query: string): string[] => query.split(/\s+/).filter(Boolean);

const findAllOccurrences = (text: string, needle: string): number[] => {
  const starts: number[] = [];
  let start = text.indexOf(needle);

  while (start !== -1) {
    starts.push(start);
    start = text.indexOf(needle, start + 1);
  }

  return starts;
};

const findFirstAtOrAfter = (starts: number[], minimum: number): number | null => {
  let low = 0;
  let high = starts.length;

  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (starts[middle] < minimum) low = middle + 1;
    else high = middle;
  }

  return starts[low] ?? null;
};

const findLastEndingAtOrBefore = (starts: number[], wordLength: number, maximumEnd: number): number | null => {
  let low = 0;
  let high = starts.length;

  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (starts[middle] + wordLength <= maximumEnd) low = middle + 1;
    else high = middle;
  }

  return starts[low - 1] ?? null;
};

const buildOccurrenceMap = (compactDocument: string, compactWords: string[]): Map<string, number[]> => {
  const occurrences = new Map<string, number[]>();

  for (const compactWord of new Set(compactWords)) {
    occurrences.set(compactWord, findAllOccurrences(compactDocument, compactWord));
  }

  return occurrences;
};

const selectSeedWordIndexes = (
  compactWords: string[],
  occurrences: Map<string, number[]>,
  maxSeedWords: number
): number[] => {
  const seedableWordIndexes: number[] = [];
  const fallbackSeedableWordIndexes: number[] = [];

  for (let wordIndex = 0; wordIndex < compactWords.length; wordIndex += 1) {
    const compactWord = compactWords[wordIndex];
    const wordOccurrences = occurrences.get(compactWord);
    if (!wordOccurrences || wordOccurrences.length === 0) continue;
    fallbackSeedableWordIndexes.push(wordIndex);
    if (compactWord.length >= 3) seedableWordIndexes.push(wordIndex);
  }

  const selectedWordIndexes = seedableWordIndexes.length > 0 ? seedableWordIndexes : fallbackSeedableWordIndexes;

  selectedWordIndexes.sort((a, b) => {
    const wordA = compactWords[a];
    const wordB = compactWords[b];
    const occurrenceDifference = (occurrences.get(wordA)?.length ?? 0) - (occurrences.get(wordB)?.length ?? 0);
    if (occurrenceDifference !== 0) return occurrenceDifference;

    const lengthDifference = wordB.length - wordA.length;
    if (lengthDifference !== 0) return lengthDifference;

    return a - b;
  });

  return selectedWordIndexes.slice(0, maxSeedWords);
};

const scoreCandidate = (compactWords: string[], candidate: Candidate): number => {
  const matchedChars = candidate.matchedWordIndexes.reduce(
    (total, wordIndex) => total + compactWords[wordIndex].length,
    0
  );
  const spanChars = candidate.compactEnd - candidate.compactStart;
  const coverage = candidate.matchedWordIndexes.length / compactWords.length;
  const density = spanChars === 0 ? 0 : matchedChars / spanChars;

  return coverage * 0.8 + density * 0.2;
};

const buildCandidateFromSeed = (
  compactWords: string[],
  occurrences: Map<string, number[]>,
  seedWordIndex: number,
  seedStart: number,
  maxGapChars: number
): Candidate => {
  let compactStart = seedStart;
  let compactEnd = seedStart + compactWords[seedWordIndex].length;
  const matchedWordIndexes = [seedWordIndex];

  for (let queryWordIndex = seedWordIndex - 1; queryWordIndex >= 0; queryWordIndex -= 1) {
    const compactWord = compactWords[queryWordIndex];
    const wordOccurrences = occurrences.get(compactWord);
    if (!wordOccurrences) continue;

    const previousStart = findLastEndingAtOrBefore(wordOccurrences, compactWord.length, compactStart);

    if (previousStart === null || compactStart - (previousStart + compactWord.length) > maxGapChars) {
      continue;
    }

    matchedWordIndexes.unshift(queryWordIndex);
    compactStart = previousStart;
  }

  for (let queryWordIndex = seedWordIndex + 1; queryWordIndex < compactWords.length; queryWordIndex += 1) {
    const compactWord = compactWords[queryWordIndex];
    const wordOccurrences = occurrences.get(compactWord);
    if (!wordOccurrences) continue;

    const searchEnd = compactEnd + maxGapChars;
    const nextStart = findFirstAtOrAfter(wordOccurrences, compactEnd);

    if (nextStart === null || nextStart > searchEnd) continue;

    matchedWordIndexes.push(queryWordIndex);
    compactEnd = nextStart + compactWord.length;
  }

  return {
    compactEnd,
    compactStart,
    matchedWordIndexes,
  };
};

export const findInexactMatches = (document: string, query: string, options: InexactOptions = {}): InexactMatch[] => {
  const queryWords = getQueryWords(query);
  if (queryWords.length === 0) return [];

  const maxGapChars = options.maxGapChars ?? DEFAULT_MAX_GAP_CHARS;
  const minMatchedWords = options.minMatchedWords ?? DEFAULT_MIN_MATCHED_WORDS;
  const maxSeedWords = options.maxSeedWords ?? DEFAULT_MAX_SEED_WORDS;
  const limit = options.limit ?? DEFAULT_LIMIT;
  const occurrences = buildOccurrenceMap(document, queryWords);
  const seedWordIndexes = selectSeedWordIndexes(queryWords, occurrences, maxSeedWords);
  const candidates: Candidate[] = [];

  for (const seedWordIndex of seedWordIndexes) {
    const compactWord = queryWords[seedWordIndex];
    const wordOccurrences = occurrences.get(compactWord);
    if (!wordOccurrences) continue;

    for (const seedStart of wordOccurrences) {
      const candidate = buildCandidateFromSeed(queryWords, occurrences, seedWordIndex, seedStart, maxGapChars);

      if (candidate.matchedWordIndexes.length >= minMatchedWords) {
        candidates.push(candidate);
      }
    }
  }

  candidates.sort((a, b) => {
    const scoreDifference = scoreCandidate(queryWords, b) - scoreCandidate(queryWords, a);
    if (scoreDifference !== 0) return scoreDifference;

    const spanA = a.compactEnd - a.compactStart;
    const spanB = b.compactEnd - b.compactStart;
    if (spanA !== spanB) return spanA - spanB;

    return a.compactStart - b.compactStart;
  });

  const matches: InexactMatch[] = [];
  const seenRanges = new Set<string>();

  for (const candidate of candidates) {
    const rangeKey = `${candidate.compactStart}:${candidate.compactEnd}`;
    if (seenRanges.has(rangeKey)) continue;
    seenRanges.add(rangeKey);

    const matchedQueryWords = candidate.matchedWordIndexes.map((wordIndex) => queryWords[wordIndex]);
    const matchedWordSet = new Set(candidate.matchedWordIndexes);
    const droppedQueryWords = queryWords.filter((_, wordIndex) => !matchedWordSet.has(wordIndex));

    matches.push({
      droppedQueryWords,
      end: candidate.compactEnd,
      matchedQueryWords,
      query,
      queryWords,
      score: scoreCandidate(queryWords, candidate),
      start: candidate.compactStart,
    });

    if (matches.length >= limit) break;
  }

  return matches;
};
