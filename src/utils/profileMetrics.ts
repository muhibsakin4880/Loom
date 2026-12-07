import { CtaChannel, DropItem } from '../types/loom';

export function computeDropViews(drop: DropItem, isSparked: boolean): number {
  const base = drop.views ?? 1;
  return base + (isSparked ? 1 : 0);
}

export function computeLoomViews(
  channel: CtaChannel,
  sparkedMap: Record<string, boolean>,
): number {
  const dropSum = channel.drops.reduce(
    (sum, drop) => sum + computeDropViews(drop, Boolean(sparkedMap[drop.id])),
    0,
  );
  return (channel.baseViewsCount ?? 0) + dropSum;
}

export interface CreatorInsights {
  totalReach: number;
  totalViews: number;
  tunedInCrowd: number;
  sparksEarned: number;
  loomsCount: number;
  dropsCount: number;
}

export function computeCreatorInsights(
  handle: string,
  channelsData: CtaChannel[],
  sparkedMap: Record<string, boolean>,
): CreatorInsights {
  const ownedLooms = channelsData.filter(
    (ch) => ch.architectHandle === handle,
  );
  const ownedIds = new Set(ownedLooms.map((ch) => ch.id));

  let sparksEarned = 0;
  let dropsCount = 0;
  let externalDropViews = 0;

  for (const ch of channelsData) {
    for (const drop of ch.drops) {
      if (drop.author.handle === handle) {
        const isSparked = Boolean(sparkedMap[drop.id]);
        dropsCount += 1;
        sparksEarned += drop.sparks + (isSparked ? 1 : 0);
        if (!ownedIds.has(ch.id)) {
          externalDropViews += computeDropViews(drop, isSparked);
        }
      }
    }
  }

  const ownedLoomViews = ownedLooms.reduce(
    (sum, ch) => sum + computeLoomViews(ch, sparkedMap),
    0,
  );
  const tunedInCrowd = ownedLooms.reduce(
    (sum, ch) => sum + ch.tunedInCount,
    0,
  );
  const totalViews = ownedLoomViews + externalDropViews;

  return {
    totalReach: totalViews,
    totalViews,
    tunedInCrowd,
    sparksEarned,
    loomsCount: ownedLooms.length,
    dropsCount,
  };
}
