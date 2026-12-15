/**
 * Curated, verified reaction GIFs.
 *
 * Every URL is a direct `media.giphy.com` GIF link, so the picker works on
 * Expo Web and native with no API key or network request at runtime. The shape
 * is intentionally simple so a Tenor/Giphy loader can replace the static list
 * later without touching the sheet UI.
 */
export interface GifReaction {
  id: string;
  label: string;
  tags: string[];
  url: string;
}

const gif = (id: string, label: string, tags: string[]): GifReaction => ({
  id,
  label,
  tags,
  url: `https://media.giphy.com/media/${id}/giphy.gif`,
});

export const GIF_REACTIONS: GifReaction[] = [
  gif('1n4iuWZFnTeN6qvdpD', 'Fire', ['fire', 'lit', 'hot']),
  gif('XUTPza8I8MyVG', 'Lit vibe', ['fire', 'vibe', 'lit']),
  gif('1236TCtX5dsGEo', 'Clap', ['clap', 'applause', 'yes']),
  gif('Rgn6cUfaN5zW', 'Big clap', ['clap', 'applause']),
  gif('anYBNhqT2BYcg', 'Laugh', ['laugh', 'lol', 'funny']),
  gif('gj0QdZ9FgqGhOBNlFS', 'LOL', ['laugh', 'lol']),
  gif('Um3ljJl8jrnHy', 'Mind blown', ['mindblown', 'wow', 'shock']),
  gif('dWBoz9T7FeSoq2L3EN', 'Whoa', ['mindblown', 'wow']),
  gif('8KXshjTuyHTHT4vY23', 'Good vibe', ['vibe', 'chill', 'love']),
  gif('bUGnyabq6EHtD8TTyV', 'Nice vibe', ['vibe', 'chill']),
  gif('m745dTCAxerHa', 'Yes', ['yes', 'agree', 'ok']),
  gif('GuDU8r5CnUoYtbS2CR', 'Absolutely', ['yes', 'agree']),
  gif('L3QT1L99qG7M6gFRpM', 'Shocked', ['shock', 'wow']),
  gif('QjrrSbYaqgi1q', 'No way', ['shock', 'wow']),
  gif('t8xgPfC5oNIRMrNooe', 'Love', ['love', 'heart']),
  gif('s6fnVyWTfM2nUKuMVY', 'Love it', ['love', 'heart']),
  gif('XNQDgvHvDFnITnAAU5', 'Chill', ['chill', 'vibe', 'calm']),
  gif('1AE8LbiGWJHjXXjEU7', 'Relax', ['chill', 'calm']),
  gif('oYtVHSxngR3lC', 'Wow', ['wow', 'shock']),
  gif('mJFW5AnlPMvkaolNYj', 'Wow wow', ['wow', 'mindblown']),
];

export function filterGifReactions(query: string): GifReaction[] {
  const clean = query.trim().toLowerCase();
  if (!clean) return GIF_REACTIONS;
  return GIF_REACTIONS.filter(
    (item) =>
      item.label.toLowerCase().includes(clean) ||
      item.tags.some((tag) => tag.includes(clean)),
  );
}
