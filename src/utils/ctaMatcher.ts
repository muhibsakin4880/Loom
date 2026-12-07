import { CtaCategory, CtaChannel } from '../types/loom';

export const ACTION_STARTER_CHIPS: { label: string; fill: string }[] = [
  { label: 'SHOW YOUR...', fill: 'SHOW YOUR ' },
  { label: 'RIGHT NOW...', fill: 'RIGHT NOW ' },
  { label: "WHAT'S IN YOUR...", fill: "WHAT'S IN YOUR " },
  { label: '3-SEC...', fill: '3-SEC ' },
  { label: 'RATE MY...', fill: 'RATE MY ' },
];

export const CTA_CATEGORIES: CtaCategory[] = [
  'Trending',
  'Fun',
  'Lifestyle',
  'Opinion',
  'City',
];

const CHANNEL_KEYWORDS: Record<string, string[]> = {
  'cta-vibe': [
    'vibe',
    'mood',
    'right',
    'now',
    'energy',
    'feeling',
    'night',
    'moment',
  ],
  'cta-workspace': [
    'workspace',
    'desk',
    'work',
    'setup',
    'office',
    'studio',
    'laptop',
    'monitor',
    'keyboard',
    'coding',
    'wfh',
  ],
  'cta-status': [
    'status',
    'current',
    'line',
    'mood',
    'thought',
    'doing',
    'update',
  ],
  'cta-opinion': [
    'opinion',
    'unpopular',
    'take',
    'hot',
    'debate',
    'thought',
    'rant',
    'truth',
    'story',
  ],
  'cta-city': [
    'city',
    'street',
    'urban',
    'downtown',
    'night',
    'walk',
    'traffic',
    'skyline',
    '10-sec',
    'view',
  ],
  'cta-studio': [
    'studio',
    'late',
    'night',
    'desk',
    'craft',
    'creative',
  ],
};

// Generic starter verbs ignored for standalone overlap unless paired with meaningful words
const STOP_WORDS = new Set([
  'show',
  'your',
  'share',
  'whats',
  "what's",
  'what',
  'in',
  'my',
  'rate',
  'the',
  'and',
  'for',
  'with',
  'this',
  'that',
  'from',
  'are',
  'you',
]);

/**
 * Instant case-insensitive keyword & fuzzy overlap matcher against live CTAs
 * to reduce fragmentation while never blocking new twists.
 */
export function findSimilarLiveCtas(
  rawQuery: string,
  channels: CtaChannel[],
  limit = 2,
  currentUserHandle: string | null = null,
): CtaChannel[] {
  const normalized = rawQuery.trim().toLowerCase();
  if (normalized.length < 3) return [];

  const tokens = normalized
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !STOP_WORDS.has(t));

  if (tokens.length === 0) return [];

  const scored: { channel: CtaChannel; score: number }[] = [];

  for (const ch of channels) {
    const access = ch.dropAccess ?? 'everyone';
    if (
      access === 'selected' &&
      (!currentUserHandle ||
        (ch.architectHandle !== currentUserHandle &&
          !(ch.allowedDroppers ?? []).includes(currentUserHandle)))
    ) {
      continue;
    }

    const titleLower = ch.title.toLowerCase();
    const titleWords = titleLower
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3);
    const extraKeywords = CHANNEL_KEYWORDS[ch.id] ?? [];
    const instructionWords = (ch.instruction ?? '')
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 3);

    let score = 0;

    if (tokens.some((tok) => titleLower.includes(tok))) {
      score += 5;
    }

    for (const tok of tokens) {
      for (const tw of titleWords) {
        if (STOP_WORDS.has(tw)) continue;
        if (tw === tok) {
          score += 6;
        } else if (tw.startsWith(tok) || tok.startsWith(tw)) {
          score += 3;
        }
      }

      for (const kw of extraKeywords) {
        if (kw === tok) {
          score += 5;
        } else if (kw.includes(tok) || tok.includes(kw)) {
          score += 3;
        }
      }

      if (instructionWords.some((iw) => iw === tok)) {
        score += 2;
      }
    }

    if (score > 0) {
      scored.push({ channel: ch, score });
    }
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.channel.baseDropsCount - a.channel.baseDropsCount;
  });

  return scored.slice(0, limit).map((s) => s.channel);
}
