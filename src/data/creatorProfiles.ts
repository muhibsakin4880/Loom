import { CtaChannel } from '../types/loom';
import { computeCreatorInsights } from '../utils/profileMetrics';

export interface CreatorProfileInfo {
  handle: string;
  displayName: string;
  initials: string;
  avatarColor: string;
  city: string;
  tagline: string;
  baseFollowersCount: number;
  avatarUrl?: string;
  coverPreviewUrl?: string;
  isArchitect?: boolean;
  tags?: string[];
  /** Active Hard Streak (days). 0 = no streak / inactive creator. */
  streakDays?: number;
}

export interface DiscoverCreatorItem extends CreatorProfileInfo {
  followersCount: number;
  reachCount: number;
  loomsBuiltCount: number;
  dropsCount: number;
  isArchitect: boolean;
}

export const INITIAL_DISCOVER_RECENT_SEARCHES: string[] = [
  'workspace',
  'rafiq',
  'night walk',
];

const KNOWN_CREATORS: Record<string, CreatorProfileInfo> = {
  '@maya.ux': {
    handle: '@maya.ux',
    displayName: 'Maya Rahman',
    initials: 'MU',
    avatarColor: '#EC4899',
    city: 'Tokyo',
    tagline: 'Interaction systems, micro-motion & quiet workspaces.',
    baseFollowersCount: 1420,
    avatarUrl:
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=640&q=80',
    coverPreviewUrl:
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=720&q=80',
    isArchitect: true,
    tags: ['design', 'workspace', 'minimal', 'tokyo', 'ux'],
  },
  '@tanvir': {
    handle: '@tanvir',
    displayName: 'Tanvir Hossain',
    initials: 'TN',
    avatarColor: '#3B82F6',
    city: 'Dhaka',
    tagline: 'Night-shift builds, ambient playlists & studio drops.',
    baseFollowersCount: 1180,
    avatarUrl:
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=640&q=80',
    coverPreviewUrl:
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=720&q=80',
    isArchitect: true,
    tags: ['studio', 'late night', 'music', 'dhaka', 'build'],
  },
  '@zara.edits': {
    handle: '@zara.edits',
    displayName: 'Zara Siddiqui',
    initials: 'ZE',
    avatarColor: '#F97316',
    city: 'Dhaka',
    tagline: 'Kinetic 10-second reels, color grades & café light.',
    baseFollowersCount: 1650,
    avatarUrl:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=640&q=80',
    coverPreviewUrl:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=720&q=80',
    isArchitect: true,
    tags: ['reels', 'film', 'coffee', 'city', 'dhaka'],
  },
  '@kabir.lens': {
    handle: '@kabir.lens',
    displayName: 'Kabir Chowdhury',
    initials: 'KL',
    avatarColor: '#8B5CF6',
    city: 'Chattogram',
    tagline: '35mm grain & 10-second city loops.',
    baseFollowersCount: 890,
    avatarUrl:
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=640&q=80',
    coverPreviewUrl:
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=720&q=80',
    tags: ['photography', '35mm', 'street', 'city', 'chattogram'],
  },
  '@arif.frames': {
    handle: '@arif.frames',
    displayName: 'Arif Mahmood',
    initials: 'AF',
    avatarColor: '#10B981',
    city: 'Sylhet',
    tagline: 'Rainy street frames, tea gardens & wide-angle video.',
    baseFollowersCount: 1090,
    avatarUrl:
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=640&q=80',
    coverPreviewUrl:
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=720&q=80',
    isArchitect: true,
    tags: ['video', 'night walk', 'rain', 'sylhet', 'frames'],
  },
  '@farhan.brew': {
    handle: '@farhan.brew',
    displayName: 'Farhan Tanzeem',
    initials: 'FB',
    avatarColor: '#F59E0B',
    city: 'Dhaka',
    tagline: '2 AM pour-overs, espresso ratios & warm desk lamps.',
    baseFollowersCount: 940,
    avatarUrl:
      'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=640&q=80',
    coverPreviewUrl:
      'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=720&q=80',
    tags: ['coffee', 'late night', 'cafe', 'lifestyle', 'desk'],
  },
  '@tania.reads': {
    handle: '@tania.reads',
    displayName: 'Tania Zaman',
    initials: 'TR',
    avatarColor: '#EC4899',
    city: 'Dhaka',
    tagline: 'Hard-won life lessons, essays & slow Sunday mornings.',
    baseFollowersCount: 1310,
    avatarUrl:
      'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=640&q=80',
    coverPreviewUrl:
      'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=720&q=80',
    isArchitect: true,
    tags: ['opinion', 'books', 'stories', 'writing', 'lesson'],
  },
  '@sadia.dhaka': {
    handle: '@sadia.dhaka',
    displayName: 'Sadia Afrin',
    initials: 'SA',
    avatarColor: '#10B981',
    city: 'Dhaka',
    tagline: 'Monsoon tea stalls, rooftop light & candid frames.',
    baseFollowersCount: 785,
    avatarUrl:
      'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=640&q=80',
    coverPreviewUrl:
      'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=720&q=80',
    tags: ['rooftop', 'dhaka', 'sunset', 'tea', 'lifestyle'],
  },
  '@mateo_v': {
    handle: '@mateo_v',
    displayName: 'Mateo Vega',
    initials: 'MV',
    avatarColor: '#3B82F6',
    city: 'Mexico City',
    tagline: '10-second city light & kinetic street cinema.',
    baseFollowersCount: 1480,
    avatarUrl:
      'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=640&q=80',
    coverPreviewUrl:
      'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=720&q=80',
    isArchitect: true,
    streakDays: 21,
    tags: ['city', 'reels', 'architecture', 'street', 'mexico city'],
  },
  '@sara_dev': {
    handle: '@sara_dev',
    displayName: 'Sara Mahmud',
    initials: 'SD',
    avatarColor: '#8B5CF6',
    city: 'Dhaka',
    tagline: 'Building calm tools and questioning noisy feeds.',
    baseFollowersCount: 1150,
    avatarUrl:
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=640&q=80',
    coverPreviewUrl:
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=720&q=80',
    isArchitect: true,
    streakDays: 0,
    tags: ['opinion', 'tech', 'workspace', 'writing', 'dhaka'],
  },
  '@rafiq.notes': {
    handle: '@rafiq.notes',
    displayName: 'Rafiq Ahmed',
    initials: 'RN',
    avatarColor: '#F59E0B',
    city: 'Dhaka',
    tagline: 'Field notes from Dhaka at sunrise.',
    baseFollowersCount: 1240,
    avatarUrl:
      'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=640&q=80',
    coverPreviewUrl:
      'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=720&q=80',
    isArchitect: true,
    tags: ['dhaka', 'morning', 'stories', 'writing', 'notes'],
  },
  '@rafiq': {
    handle: '@rafiq',
    displayName: 'Rafiq Ahmed',
    initials: 'RA',
    avatarColor: '#F59E0B',
    city: 'Dhaka',
    tagline: 'Prompt architect & early-morning street observer.',
    baseFollowersCount: 1240,
    avatarUrl:
      'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=640&q=80',
    coverPreviewUrl:
      'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=720&q=80',
    isArchitect: true,
    streakDays: 14,
    tags: ['vibe', 'city', 'street', 'dhaka', 'architect'],
  },
  '@nadia': {
    handle: '@nadia',
    displayName: 'Nadia Karim',
    initials: 'NK',
    avatarColor: '#EC4899',
    city: 'Dhaka',
    tagline: 'One-liners, rainy moods, and honest status drops.',
    baseFollowersCount: 980,
    avatarUrl:
      'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=640&q=80',
    coverPreviewUrl:
      'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=720&q=80',
    isArchitect: true,
    streakDays: 6,
    tags: ['status', 'vibe', 'mood', 'writing', 'dhaka'],
  },
  '@tarik.lens': {
    handle: '@tarik.lens',
    displayName: 'Tarik Hasan',
    initials: 'TL',
    avatarColor: '#FF4F2B',
    city: 'Dhaka',
    tagline: 'Night rain reels and skyline reflections.',
    baseFollowersCount: 842,
    avatarUrl:
      'https://images.unsplash.com/photo-1504257432389-52343af06ae3?auto=format&fit=crop&w=640&q=80',
    coverPreviewUrl:
      'https://images.unsplash.com/photo-1504257432389-52343af06ae3?auto=format&fit=crop&w=720&q=80',
    tags: ['night walk', 'rain', 'skyline', 'reel'],
  },
  '@noor.writes': {
    handle: '@noor.writes',
    displayName: 'Noor Islam',
    initials: 'NW',
    avatarColor: '#3B82F6',
    city: 'Chattogram',
    tagline: '2 AM thoughts, lo-fi beats, and quiet words.',
    baseFollowersCount: 615,
    avatarUrl:
      'https://images.unsplash.com/photo-1488426862026-3ee34a7d66df?auto=format&fit=crop&w=640&q=80',
    coverPreviewUrl:
      'https://images.unsplash.com/photo-1488426862026-3ee34a7d66df?auto=format&fit=crop&w=720&q=80',
    tags: ['writing', 'lofi', 'late night', 'coffee'],
  },
  '@maya.desk': {
    handle: '@maya.desk',
    displayName: 'Maya Sato',
    initials: 'MD',
    avatarColor: '#10B981',
    city: 'Tokyo',
    tagline: 'Minimal setups, pour-overs, and warm desk light.',
    baseFollowersCount: 730,
    avatarUrl:
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=640&q=80',
    coverPreviewUrl:
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=720&q=80',
    tags: ['workspace', 'desk', 'tokyo', 'coffee'],
  },
  '@kenji.cuts': {
    handle: '@kenji.cuts',
    displayName: 'Kenji Park',
    initials: 'KC',
    avatarColor: '#EC4899',
    city: 'Seoul',
    tagline: 'Late-night alleys and 10-second cuts.',
    baseFollowersCount: 518,
    avatarUrl:
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=640&q=80',
    coverPreviewUrl:
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=720&q=80',
    tags: ['seoul', 'reels', 'night', 'city'],
  },
  '@aranya.v': {
    handle: '@aranya.v',
    displayName: 'Aranya Chowdhury',
    initials: 'AV',
    avatarColor: '#FF4F2B',
    city: 'Dhaka',
    tagline: 'Aerial views and golden hour silhouettes.',
    baseFollowersCount: 690,
    avatarUrl:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=640&q=80',
    coverPreviewUrl:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=720&q=80',
    tags: ['sunset', 'city', 'terrace', 'reel'],
  },
  '@omar.dev': {
    handle: '@omar.dev',
    displayName: 'Omar Faruk',
    initials: 'OD',
    avatarColor: '#FF4F2B',
    city: 'Dhaka',
    tagline: 'Shipping clean code before dinner.',
    baseFollowersCount: 910,
    avatarUrl:
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=640&q=80',
    coverPreviewUrl:
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=720&q=80',
    isArchitect: true,
    tags: ['workspace', 'coding', 'setup', 'video'],
  },
  '@farhan.ux': {
    handle: '@farhan.ux',
    displayName: 'Farhan Kabir',
    initials: 'FU',
    avatarColor: '#8B5CF6',
    city: 'Dhaka',
    tagline: 'Product design frames and workspace rituals.',
    baseFollowersCount: 640,
    avatarUrl:
      'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=640&q=80',
    coverPreviewUrl:
      'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=720&q=80',
    tags: ['workspace', 'ux', 'wireframe', 'dhaka'],
  },
  '@omar.codes': {
    handle: '@omar.codes',
    displayName: 'Omar Faruk',
    initials: 'OC',
    avatarColor: '#FF4F2B',
    city: 'Dhaka',
    tagline: 'Midnight espresso & clean mobile UI.',
    baseFollowersCount: 910,
    avatarUrl:
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=640&q=80',
    coverPreviewUrl:
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=720&q=80',
    tags: ['workspace', 'code', 'espresso', 'mobile'],
  },
  '@zara.vibes': {
    handle: '@zara.vibes',
    displayName: 'Zara Alam',
    initials: 'ZV',
    avatarColor: '#F59E0B',
    city: 'Dhaka',
    tagline: 'Late-night vinyls & one-line honesty.',
    baseFollowersCount: 590,
    avatarUrl:
      'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=640&q=80',
    coverPreviewUrl:
      'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=720&q=80',
    tags: ['vinyl', 'night', 'music', 'mood'],
  },
};

export const YOU_FOLLOWERS_HANDLES: string[] = [
  '@rafiq.notes',
  '@nadia',
  '@tanvir',
  '@maya.ux',
  '@sadia.dhaka',
  '@kabir.lens',
  '@zara.vibes',
];

export const YOU_MOCK_FOLLOWERS: CreatorProfileInfo[] = YOU_FOLLOWERS_HANDLES.map(
  (h) => KNOWN_CREATORS[h],
);

function formatFallbackName(handle: string): string {
  const clean = handle.replace(/^@/, '').replace(/[._-]+/g, ' ').trim();
  if (!clean) return 'Loom Creator';
  return clean
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function getFallbackInitials(handle: string): string {
  const clean = handle.replace(/^@/, '').replace(/[^a-zA-Z0-9]/g, '');
  if (!clean) return 'LC';
  return clean.slice(0, 2).toUpperCase();
}

export function resolveCreatorProfile(
  handle: string,
  channels: CtaChannel[],
): CreatorProfileInfo {
  const known = KNOWN_CREATORS[handle];
  if (known) return known;

  for (const ch of channels) {
    const match = ch.drops.find((d) => d.author.handle === handle);
    if (match) {
      return {
        handle,
        displayName: formatFallbackName(handle),
        initials: match.author.initials,
        avatarColor: match.author.avatarColor,
        city: match.author.city,
        tagline: `Active dropper across ${channels.filter((c) => c.drops.some((d) => d.author.handle === handle)).length || 1} live Looms.`,
        baseFollowersCount: 320,
        avatarUrl: match.mediaUrl || match.imageUrl,
        coverPreviewUrl: match.mediaUrl || match.imageUrl,
        streakDays: 0,
      };
    }
  }

  return {
    handle,
    displayName: formatFallbackName(handle),
    initials: getFallbackInitials(handle),
    avatarColor: '#FF4F2B',
    city: 'Dhaka',
    tagline: 'Starting prompts & sharing live moments on Loom.',
    baseFollowersCount: 280,
    streakDays: 0,
  };
}

export function buildDiscoverCreatorsDirectory(
  channels: CtaChannel[],
  sparkedMap: Record<string, boolean>,
  followedCreators: string[],
  currentUserHandle: string | null,
): DiscoverCreatorItem[] {
  const excludedHandle = currentUserHandle || '@you';
  const orderedHandles: string[] = [...Object.keys(KNOWN_CREATORS)];
  const seen = new Set<string>(orderedHandles);

  for (const ch of channels) {
    if (ch.architectHandle && !seen.has(ch.architectHandle)) {
      seen.add(ch.architectHandle);
      orderedHandles.push(ch.architectHandle);
    }
    for (const drop of ch.drops) {
      if (drop.author.handle && !seen.has(drop.author.handle)) {
        seen.add(drop.author.handle);
        orderedHandles.push(drop.author.handle);
      }
    }
  }

  const followedSet = new Set(followedCreators);

  return orderedHandles
    .filter((handle) => handle !== '@you' && handle !== excludedHandle)
    .map((handle) => {
      const profile = resolveCreatorProfile(handle, channels);
      const insights = computeCreatorInsights(handle, channels, sparkedMap);
      const isFollowing = followedSet.has(handle);
      const followersCount = profile.baseFollowersCount + (isFollowing ? 1 : 0);
      const reachCount =
        insights.totalReach > 0
          ? insights.totalReach
          : Math.round(profile.baseFollowersCount * 14.2);

      return {
        ...profile,
        followersCount,
        reachCount,
        loomsBuiltCount: insights.loomsCount,
        dropsCount: insights.dropsCount,
        isArchitect: insights.loomsCount > 0 || Boolean(profile.isArchitect),
      };
    });
}
