import { DiscoverCreatorItem } from '../data/creatorProfiles';
import { CtaChannel } from '../types/loom';
import {
  extractNumericLoomSearchQuery,
  isEightDigitNumericId,
} from './loomId';

export interface DiscoverSearchResults {
  query: string;
  cleanQuery: string;
  exactLooms: CtaChannel[];
  exactCreators: DiscoverCreatorItem[];
  similarLooms: CtaChannel[];
  similarCreators: DiscoverCreatorItem[];
}

export type DiscoverForYouEntry =
  | { kind: 'loom'; key: string; channel: CtaChannel }
  | { kind: 'creator'; key: string; creator: DiscoverCreatorItem };

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  if (Math.abs(m - n) > 4) return Math.abs(m - n);

  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);

  for (let j = 0; j <= n; j += 1) {
    prev[j] = j;
  }

  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    const chA = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j += 1) {
      const cost = chA === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j += 1) {
      prev[j] = curr[j];
    }
  }
  return prev[n];
}

function tokenize(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/^@+/, '')
    .split(/[\s.,/_-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
}

function scoreTokenAgainstWords(queryToken: string, words: string[]): number {
  if (!queryToken || words.length === 0) return 0;
  let best = 0;

  for (const word of words) {
    if (!word) continue;
    if (word === queryToken) {
      best = Math.max(best, 100);
      continue;
    }
    if (word.startsWith(queryToken)) {
      best = Math.max(best, 88);
      continue;
    }
    if (queryToken.length >= 2 && word.includes(queryToken)) {
      best = Math.max(best, 76);
      continue;
    }
    if (queryToken.length >= 3 && Math.abs(word.length - queryToken.length) <= 2) {
      const dist = levenshtein(queryToken, word);
      if (dist === 1) {
        best = Math.max(best, 72);
      } else if (dist === 2 && Math.max(queryToken.length, word.length) >= 6) {
        best = Math.max(best, 58);
      }
    }
    // Partial prefix match when user makes a late-character typo (e.g. "workspce" vs "workspace")
    if (
      queryToken.length >= 4 &&
      word.length >= 4 &&
      word.slice(0, 3) === queryToken.slice(0, 3)
    ) {
      best = Math.max(best, 52);
    }
  }

  return best;
}

export function findHighlightRange(
  text: string,
  rawQuery: string,
): { start: number; end: number } | null {
  const clean = rawQuery.trim().replace(/^@+/, '').toLowerCase();
  if (!clean) return null;
  const idx = text.toLowerCase().indexOf(clean);
  if (idx >= 0) {
    return { start: idx, end: idx + clean.length };
  }
  const firstToken = clean.split(/\s+/).find((t) => t.length >= 2);
  if (!firstToken) return null;
  const tokIdx = text.toLowerCase().indexOf(firstToken);
  if (tokIdx >= 0) {
    return { start: tokIdx, end: tokIdx + firstToken.length };
  }
  return null;
}

function scoreExactLoom(
  channel: CtaChannel,
  cleanQuery: string,
  numericLookupDigits: string | null,
  tokens: string[],
): number {
  const numericId = channel.numericId ?? '';
  const isExactNumericId =
    Boolean(numericLookupDigits) &&
    isEightDigitNumericId(numericLookupDigits!) &&
    numericId === numericLookupDigits;

  // Invite-Only Looms stay hidden from partial/casual matches and resolve
  // ONLY on an exact full 8-digit numeric ID lookup (supporting "21212564" or "LID 21212564").
  if ((channel.dropAccess ?? 'everyone') === 'selected') {
    return isExactNumericId ? 1200 : 0;
  }

  if (isExactNumericId) return 1200;
  if (numericLookupDigits && numericLookupDigits.length >= 2 && numericId) {
    if (numericId.startsWith(numericLookupDigits)) return 960;
    if (numericLookupDigits.length >= 3 && numericId.includes(numericLookupDigits)) {
      return 820;
    }
  }

  const titleLower = channel.title.toLowerCase();
  const categoryLower = (channel.category || '').toLowerCase();
  const rawInstruction = channel.instruction?.trim() || '';
  const hasEmojiLegend =
    rawInstruction.includes('📷') ||
    rawInstruction.includes('📸') ||
    rawInstruction.includes('🎬');
  const instructionLower = hasEmojiLegend ? '' : rawInstruction.toLowerCase();

  if (titleLower === cleanQuery) return 1000;
  if (titleLower.startsWith(cleanQuery)) return 920;

  const titleWords = tokenize(channel.title);
  if (titleWords.some((w) => w === cleanQuery)) return 880;
  if (cleanQuery.length >= 2 && titleWords.some((w) => w.startsWith(cleanQuery))) {
    return 840;
  }
  if (cleanQuery.length >= 2 && titleLower.includes(cleanQuery)) return 790;

  if (
    tokens.length > 1 &&
    tokens.every(
      (t) =>
        titleLower.includes(t) ||
        categoryLower.includes(t) ||
        instructionLower.includes(t),
    )
  ) {
    return 740;
  }

  if (
    cleanQuery.length >= 2 &&
    (categoryLower === cleanQuery || categoryLower.startsWith(cleanQuery))
  ) {
    return 690;
  }

  if (cleanQuery.length >= 3 && instructionLower.includes(cleanQuery)) {
    return 650;
  }

  return 0;
}

function scoreExactCreator(
  creator: DiscoverCreatorItem,
  cleanQuery: string,
  tokens: string[],
): number {
  const handleLower = creator.handle.replace(/^@+/, '').toLowerCase();
  const nameLower = creator.displayName.toLowerCase();

  if (handleLower === cleanQuery || nameLower === cleanQuery) return 1000;
  if (handleLower.startsWith(cleanQuery) || nameLower.startsWith(cleanQuery)) {
    return 910;
  }

  const handleWords = tokenize(handleLower);
  const nameWords = tokenize(nameLower);
  if (
    cleanQuery.length >= 2 &&
    (handleWords.some((w) => w.startsWith(cleanQuery)) ||
      nameWords.some((w) => w.startsWith(cleanQuery)))
  ) {
    return 850;
  }

  if (
    cleanQuery.length >= 2 &&
    (handleLower.includes(cleanQuery) || nameLower.includes(cleanQuery))
  ) {
    return 780;
  }

  if (
    tokens.length > 1 &&
    tokens.every((t) => handleLower.includes(t) || nameLower.includes(t))
  ) {
    return 720;
  }

  return 0;
}

function scoreSimilarLoom(
  channel: CtaChannel,
  cleanQuery: string,
  tokens: string[],
): number {
  const titleWords = tokenize(channel.title);
  const categoryWords = tokenize(channel.category || '');
  const instructionWords = tokenize(channel.instruction || '');
  const architectWords = tokenize(channel.architectHandle);
  const dropCorpusWords = channel.drops.slice(0, 5).flatMap((d) =>
    tokenize(
      [
        d.title || '',
        d.text || '',
        d.caption || '',
        d.statement || '',
        d.headline || '',
        d.author.city || '',
      ].join(' '),
    ),
  );

  const queryParts = tokens.length > 0 ? tokens : [cleanQuery];
  let relevance = 0;

  for (const part of queryParts) {
    relevance += scoreTokenAgainstWords(part, titleWords) * 2.4;
    relevance += scoreTokenAgainstWords(part, categoryWords) * 1.8;
    relevance += scoreTokenAgainstWords(part, instructionWords) * 1.3;
    relevance += scoreTokenAgainstWords(part, architectWords) * 1.2;
    relevance += scoreTokenAgainstWords(part, dropCorpusWords) * 0.7;
  }

  const popularityBoost = Math.max(0, 12 - channel.trendingRank) * 2.5;
  return relevance + popularityBoost;
}

function scoreSimilarCreator(
  creator: DiscoverCreatorItem,
  cleanQuery: string,
  tokens: string[],
): number {
  const handleWords = tokenize(creator.handle);
  const nameWords = tokenize(creator.displayName);
  const tagWords = (creator.tags || []).flatMap((t) => tokenize(t));
  const bioWords = tokenize(creator.tagline || '');
  const cityWords = tokenize(creator.city || '');

  const queryParts = tokens.length > 0 ? tokens : [cleanQuery];
  let relevance = 0;

  for (const part of queryParts) {
    relevance += scoreTokenAgainstWords(part, handleWords) * 2.5;
    relevance += scoreTokenAgainstWords(part, nameWords) * 2.1;
    relevance += scoreTokenAgainstWords(part, tagWords) * 1.6;
    relevance += scoreTokenAgainstWords(part, cityWords) * 1.4;
    relevance += scoreTokenAgainstWords(part, bioWords) * 1.1;
  }

  const popularityBoost =
    Math.min(20, creator.followersCount / 120) + (creator.isArchitect ? 6 : 0);
  return relevance + popularityBoost;
}

export function searchDiscoverCatalogue(
  rawQuery: string,
  channels: CtaChannel[],
  creators: DiscoverCreatorItem[],
  dismissedIds: Set<string>,
): DiscoverSearchResults {
  const query = rawQuery.trim();
  const cleanQuery = query.toLowerCase().replace(/^@+/, '');
  const numericLookupDigits = extractNumericLoomSearchQuery(query);
  const tokens = tokenize(cleanQuery);

  if (!cleanQuery) {
    return {
      query,
      cleanQuery,
      exactLooms: [],
      exactCreators: [],
      similarLooms: [],
      similarCreators: [],
    };
  }

  const exactLoomScored: Array<{ item: CtaChannel; score: number }> = [];
  for (const ch of channels) {
    const score = scoreExactLoom(ch, cleanQuery, numericLookupDigits, tokens);
    if (score > 0) {
      exactLoomScored.push({ item: ch, score });
    }
  }
  exactLoomScored.sort(
    (a, b) => b.score - a.score || a.item.trendingRank - b.item.trendingRank,
  );
  const exactLooms = exactLoomScored.map((e) => e.item);
  const exactLoomIds = new Set(exactLooms.map((c) => c.id));

  const exactCreatorScored: Array<{ item: DiscoverCreatorItem; score: number }> = [];
  for (const creator of creators) {
    const score = scoreExactCreator(creator, cleanQuery, tokens);
    if (score > 0) {
      exactCreatorScored.push({ item: creator, score });
    }
  }
  exactCreatorScored.sort(
    (a, b) => b.score - a.score || b.item.followersCount - a.item.followersCount,
  );
  const exactCreators = exactCreatorScored.map((e) => e.item);
  const exactCreatorHandles = new Set(exactCreators.map((c) => c.handle));

  // Always compute Similar Looms excluding exact matches, invite-only Looms, & user-removed suggestions
  const remainingLooms = channels.filter(
    (ch) =>
      (ch.dropAccess ?? 'everyone') !== 'selected' &&
      !exactLoomIds.has(ch.id) &&
      !dismissedIds.has(`loom:${ch.id}`),
  );
  const similarLooms = remainingLooms
    .map((ch) => ({
      item: ch,
      score: scoreSimilarLoom(ch, cleanQuery, tokens),
    }))
    .sort((a, b) => b.score - a.score || a.item.trendingRank - b.item.trendingRank)
    .map((entry) => entry.item);

  // Always compute Similar Creators excluding exact matches & user-removed suggestions
  const remainingCreators = creators.filter(
    (c) => !exactCreatorHandles.has(c.handle) && !dismissedIds.has(`creator:${c.handle}`),
  );
  const similarCreators = remainingCreators
    .map((c) => ({
      item: c,
      score: scoreSimilarCreator(c, cleanQuery, tokens),
    }))
    .sort((a, b) => b.score - a.score || b.item.followersCount - a.item.followersCount)
    .map((entry) => entry.item);

  return {
    query,
    cleanQuery,
    exactLooms,
    exactCreators,
    similarLooms,
    similarCreators,
  };
}

export function buildForYouEntries(
  channels: CtaChannel[],
  creators: DiscoverCreatorItem[],
  dismissedIds: Set<string>,
  refreshSeed: number,
): DiscoverForYouEntry[] {
  const availableLooms = channels.filter((c) => !dismissedIds.has(`loom:${c.id}`));
  const availableCreators = creators.filter(
    (c) => !dismissedIds.has(`creator:${c.handle}`),
  );

  // Rotate cleanly when Refresh is tapped so new items always rise to the top
  const rotateList = <T,>(list: T[], shift: number): T[] => {
    if (list.length <= 1) return list;
    const offset = ((shift % list.length) + list.length) % list.length;
    return [...list.slice(offset), ...list.slice(0, offset)];
  };

  const rotatedLooms = rotateList(availableLooms, refreshSeed * 2);
  const rotatedCreators = rotateList(availableCreators, refreshSeed * 3);

  const combined: DiscoverForYouEntry[] = [];
  const maxPairs = Math.max(rotatedLooms.length, rotatedCreators.length);
  for (let i = 0; i < maxPairs && combined.length < 8; i += 1) {
    if (i < rotatedLooms.length) {
      combined.push({
        kind: 'loom',
        key: `fy-loom-${rotatedLooms[i].id}`,
        channel: rotatedLooms[i],
      });
    }
    if (combined.length < 8 && i < rotatedCreators.length) {
      combined.push({
        kind: 'creator',
        key: `fy-creator-${rotatedCreators[i].handle}`,
        creator: rotatedCreators[i],
      });
    }
  }

  return combined;
}
