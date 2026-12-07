import { CtaChannel } from '../types/loom';

export interface CreatorProfileInfo {
  handle: string;
  displayName: string;
  initials: string;
  avatarColor: string;
  city: string;
  tagline: string;
  baseFollowersCount: number;
}

const KNOWN_CREATORS: Record<string, CreatorProfileInfo> = {
  '@rafiq': {
    handle: '@rafiq',
    displayName: 'Rafiq Ahmed',
    initials: 'RA',
    avatarColor: '#F59E0B',
    city: 'Dhaka',
    tagline: 'Prompt architect & early-morning street observer.',
    baseFollowersCount: 1240,
  },
  '@nadia': {
    handle: '@nadia',
    displayName: 'Nadia Karim',
    initials: 'NK',
    avatarColor: '#EC4899',
    city: 'Dhaka',
    tagline: 'One-liners, rainy moods, and honest status drops.',
    baseFollowersCount: 980,
  },
  '@mateo_v': {
    handle: '@mateo_v',
    displayName: 'Mateo Vega',
    initials: 'MV',
    avatarColor: '#3B82F6',
    city: 'Mexico City',
    tagline: '10-second city light & kinetic street cinema.',
    baseFollowersCount: 1480,
  },
  '@sara_dev': {
    handle: '@sara_dev',
    displayName: 'Sara Mahmud',
    initials: 'SD',
    avatarColor: '#8B5CF6',
    city: 'Dhaka',
    tagline: 'Building calm tools and questioning noisy feeds.',
    baseFollowersCount: 1150,
  },
  '@tarik.lens': {
    handle: '@tarik.lens',
    displayName: 'Tarik Hasan',
    initials: 'TL',
    avatarColor: '#FF4F2B',
    city: 'Dhaka',
    tagline: 'Night rain reels and skyline reflections.',
    baseFollowersCount: 842,
  },
  '@noor.writes': {
    handle: '@noor.writes',
    displayName: 'Noor Islam',
    initials: 'NW',
    avatarColor: '#3B82F6',
    city: 'Chattogram',
    tagline: '2 AM thoughts, lo-fi beats, and quiet words.',
    baseFollowersCount: 615,
  },
  '@maya.desk': {
    handle: '@maya.desk',
    displayName: 'Maya Sato',
    initials: 'MD',
    avatarColor: '#10B981',
    city: 'Tokyo',
    tagline: 'Minimal setups, pour-overs, and warm desk light.',
    baseFollowersCount: 730,
  },
  '@rafiq.notes': {
    handle: '@rafiq.notes',
    displayName: 'Rafiq Ahmed',
    initials: 'RN',
    avatarColor: '#F59E0B',
    city: 'Dhaka',
    tagline: 'Field notes from Dhaka at sunrise.',
    baseFollowersCount: 1240,
  },
  '@kenji.cuts': {
    handle: '@kenji.cuts',
    displayName: 'Kenji Park',
    initials: 'KC',
    avatarColor: '#EC4899',
    city: 'Seoul',
    tagline: 'Late-night alleys and 10-second cuts.',
    baseFollowersCount: 518,
  },
  '@aranya.v': {
    handle: '@aranya.v',
    displayName: 'Aranya Chowdhury',
    initials: 'AV',
    avatarColor: '#FF4F2B',
    city: 'Dhaka',
    tagline: 'Aerial views and golden hour silhouettes.',
    baseFollowersCount: 690,
  },
  '@omar.dev': {
    handle: '@omar.dev',
    displayName: 'Omar Faruk',
    initials: 'OD',
    avatarColor: '#FF4F2B',
    city: 'Dhaka',
    tagline: 'Shipping clean code before dinner.',
    baseFollowersCount: 910,
  },
  '@farhan.ux': {
    handle: '@farhan.ux',
    displayName: 'Farhan Kabir',
    initials: 'FU',
    avatarColor: '#FF4F2B',
    city: 'Dhaka',
    tagline: 'Product design frames and workspace rituals.',
    baseFollowersCount: 640,
  },
  '@omar.codes': {
    handle: '@omar.codes',
    displayName: 'Omar Faruk',
    initials: 'OC',
    avatarColor: '#FF4F2B',
    city: 'Dhaka',
    tagline: 'Midnight espresso & clean mobile UI.',
    baseFollowersCount: 910,
  },
  '@tanvir': {
    handle: '@tanvir',
    displayName: 'Tanvir Hossain',
    initials: 'TN',
    avatarColor: '#3B82F6',
    city: 'Dhaka',
    tagline: 'Night-shift builds, ambient playlists & studio drops.',
    baseFollowersCount: 540,
  },
  '@maya.ux': {
    handle: '@maya.ux',
    displayName: 'Maya Rahman',
    initials: 'MU',
    avatarColor: '#EC4899',
    city: 'Tokyo',
    tagline: 'Interaction systems, micro-motion & quiet workspaces.',
    baseFollowersCount: 825,
  },
  '@sadia.dhaka': {
    handle: '@sadia.dhaka',
    displayName: 'Sadia Afrin',
    initials: 'SA',
    avatarColor: '#10B981',
    city: 'Dhaka',
    tagline: 'Monsoon tea stalls, rooftop light & candid frames.',
    baseFollowersCount: 472,
  },
  '@kabir.lens': {
    handle: '@kabir.lens',
    displayName: 'Kabir Chowdhury',
    initials: 'KL',
    avatarColor: '#8B5CF6',
    city: 'Chattogram',
    tagline: '35mm grain & 10-second city loops.',
    baseFollowersCount: 660,
  },
  '@zara.vibes': {
    handle: '@zara.vibes',
    displayName: 'Zara Alam',
    initials: 'ZV',
    avatarColor: '#F59E0B',
    city: 'Dhaka',
    tagline: 'Late-night vinyls & one-line honesty.',
    baseFollowersCount: 590,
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
  };
}
