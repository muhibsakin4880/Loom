import { CtaChannel, DropAuthor, FeedTab, LoomUser } from '../types/loom';

export const DEFAULT_SIGNED_IN_USER: LoomUser = {
  handle: '@you',
  displayName: 'Arif Hasan',
  tagline: 'Starting prompts & collecting midnight stories.',
  baseFollowersCount: 1200,
  initials: 'AH',
  avatarColor: '#FF4F2B',
  city: 'Dhaka',
  authMethod: 'google',
};

const YOU_AUTHOR: DropAuthor = {
  handle: DEFAULT_SIGNED_IN_USER.handle,
  initials: DEFAULT_SIGNED_IN_USER.initials,
  avatarColor: DEFAULT_SIGNED_IN_USER.avatarColor,
  city: DEFAULT_SIGNED_IN_USER.city,
};

export const INITIAL_FOLLOWED_CREATORS: string[] = ['@rafiq', '@nadia'];
export const INITIAL_TUNED_IN_LOOMS: string[] = ['cta-workspace', 'cta-city'];

export const CTA_CHANNELS: CtaChannel[] = [
  // Vertical CTA #1: Default Landing Mixed Showcase (demos all 4 formats back-to-back horizontally)
  {
    id: 'cta-vibe',
    numericId: '21212564',
    title: "WHAT'S YOUR VIBE RIGHT NOW?",
    instruction: '📷 Photo · 🎬 Reel · ✍️ Status & Story',
    category: 'Fun',
    architectHandle: '@rafiq',
    // FLASH + DROP CAP: 2h 14m 09s window AND 3 spots left — whichever hits first.
    isFlash: true,
    expiresAt: Date.now() + 8049000,
    maxDrops: 18403,
    lastContributionAt: Date.now(),
    formatRule: 'Mixed',
    baseDropsCount: 18400,
    tunedInCount: 6200,
    totalDropsLabel: '18.4k drops',
    heroActionLabel: "WHAT'S YOUR VIBE RIGHT NOW?",
    baseMomentumCount: 38,
    momentumText: '🔥 38 people dropped in the last 5m',
    trendingRank: 1,
    freshRank: 2,
    drops: [
      // Drop 1: Reel + Light Caption (Layout B: full-bleed reel with clean 1-line caption)
      {
        id: 'vibe-1',
        kind: 'reel',
        mediaType: 'reel',
        videoDurationSec: 10,
        author: {
          handle: '@tarik.lens',
          initials: 'TL',
          avatarColor: '#FF4F2B',
          city: 'Dhaka',
        },
        timeAgo: '2m ago',
        sparks: 1842,
        views: 18400,
        caption: 'Monsoon rain on the windshield, emerald traffic lights, zero rush tonight.',
        imageUrl:
          'https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1080&q=80',
        mediaUrl:
          'https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#1E1216', '#100E14', '#09090B'],
        comments: [
          {
            id: 'cm-vibe1-1',
            authorHandle: '@maya.ux',
            authorName: 'Maya Rahman',
            authorAvatar:
              'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=640&q=80',
            text: 'Monsoon nights in Dhaka genuinely have their own natural color grade.',
            sparksCount: 42,
            createdAt: '1m',
          },
          {
            id: 'cm-vibe1-2',
            authorHandle: '@kabir.lens',
            authorName: 'Kabir Chowdhury',
            authorAvatar:
              'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=640&q=80',
            text: 'Caught this exact glass reflection near the flyover.',
            mediaType: 'photo',
            mediaUrl:
              'https://images.unsplash.com/photo-1516483638261-f4dbaf036963?auto=format&fit=crop&w=1080&q=80',
            sparksCount: 18,
            createdAt: '3m',
          },
          {
            id: 'cm-vibe1-3',
            authorHandle: '@sadia.dhaka',
            authorName: 'Sadia Afrin',
            authorAvatar:
              'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=640&q=80',
            text: 'This is the vibe.',
            mediaType: 'gif',
            mediaUrl: 'https://media.giphy.com/media/8KXshjTuyHTHT4vY23/giphy.gif',
            sparksCount: 27,
            createdAt: '6m',
          },
        ],
      },
      // Pre-seeded Permanent Story Drop #1: 4 frames (Photo + Text + Photo + Photo)
      {
        id: 'vibe-story-1',
        kind: 'story',
        mediaType: 'story',
        author: {
          handle: '@sadia.dhaka',
          initials: 'SA',
          avatarColor: '#10B981',
          city: 'Dhaka',
        },
        timeAgo: '5m ago',
        sparks: 1715,
        views: 15600,
        mediaUrl:
          'https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=1080&q=80',
        imageUrl:
          'https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#161A22', '#0E1015', '#09090B'],
        storyFrames: [
          {
            id: 'vibe-story-1-f1',
            kind: 'photo',
            mediaUrl:
              'https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=1080&q=80',
            text: '6:15 PM · Golden mist settling right after the rain stopped.',
            durationMs: 5000,
          },
          {
            id: 'vibe-story-1-f2',
            kind: 'text',
            text: 'Left my phone on silent for two hours and walked without headphones for the first time all month.',
            durationMs: 5000,
          },
          {
            id: 'vibe-story-1-f3',
            kind: 'photo',
            mediaUrl:
              'https://images.unsplash.com/photo-1502082553048-f009c37129b9?auto=format&fit=crop&w=1080&q=80',
            text: 'Streetlights flickering on under the wet canopy.',
            durationMs: 5000,
          },
          {
            id: 'vibe-story-1-f4',
            kind: 'photo',
            mediaUrl:
              'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1080&q=80',
            text: 'Warm plate on the table before opening Figma again.',
            durationMs: 5000,
          },
        ],
        comments: [
          {
            id: 'cm-story1-1',
            authorHandle: '@maya.ux',
            authorName: 'Maya Rahman',
            authorAvatar:
              'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=640&q=80',
            text: 'That second frame hits — walking without audio resets the whole week.',
            sparksCount: 19,
            createdAt: '3m',
          },
          {
            id: 'cm-story1-2',
            authorHandle: '@rafiq.notes',
            authorName: 'Rafiq Notes',
            authorAvatar:
              'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=640&q=80',
            text: 'Four frames that feel like a whole evening.',
            sparksCount: 11,
            createdAt: '1m',
          },
        ],
      },
      // Pre-seeded Drop #6 for @you: Reel in WHAT'S YOUR VIBE RIGHT NOW? (0:08 · ⚡ 510 · 3.2k views)
      {
        id: 'vibe-you-1',
        kind: 'reel',
        mediaType: 'reel',
        videoDurationSec: 8,
        author: YOU_AUTHOR,
        timeAgo: '28m ago',
        sparks: 510,
        views: 3200,
        caption: 'Midnight cut loop before closing the lid for the night.',
        imageUrl:
          'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=1080&q=80',
        mediaUrl:
          'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#231217', '#130D11', '#09090B'],
        comments: [
          {
            id: 'cm-vibeyou-1',
            authorHandle: '@tanvir',
            authorName: 'Tanvir Ahmed',
            authorAvatar:
              'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=640&q=80',
            text: 'Loop transition is way too smooth.',
            mediaType: 'gif',
            mediaUrl: 'https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/giphy.gif',
            sparksCount: 14,
            createdAt: '12m',
          },
        ],
      },
      // Pre-seeded Demo Video #2: Substantive Multi-Line Status Text + Attached 16:9 Video (2:15)
      {
        id: 'vibe-video-1',
        kind: 'video',
        mediaType: 'video',
        durationSec: 135,
        videoDurationSec: 135,
        aspectRatio: 16 / 9,
        author: {
          handle: '@zara.edits',
          initials: 'ZE',
          avatarColor: '#FF4F2B',
          city: 'Dhaka',
        },
        timeAgo: '4m ago',
        sparks: 1612,
        views: 14900,
        text:
          'Took a wide two-minute cut of the elevated walkway after the storm cleared.\n\nNotice how the wet concrete reflects the sodium lights once everyone slows down instead of sprinting for the last bus.\n\nFull uncut soundscape — unmute for the rain.',
        imageUrl:
          'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1280&h=720&q=80',
        mediaUrl:
          'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1280&h=720&q=80',
        backdropGradient: ['#0D0D11', '#0B0B0E', '#09090B'],
        comments: [
          {
            id: 'cm-video1-1',
            authorHandle: '@tania.reads',
            authorName: 'Tania Zaman',
            authorAvatar:
              'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=640&q=80',
            text: 'Leaving the sound uncut is what makes two minutes fly by.',
            sparksCount: 24,
            createdAt: '2m',
          },
        ],
      },
      // Drop 2: Pure Short Status (Layout A Short: 1–4 lines frameless typography)
      {
        id: 'vibe-2',
        kind: 'text_status',
        author: {
          handle: '@noor.writes',
          initials: 'NW',
          avatarColor: '#3B82F6',
          city: 'Chattogram',
        },
        timeAgo: '6m ago',
        sparks: 1290,
        views: 11200,
        text: 'Rain outside, lo-fi in one ear, and zero urge to check email until sunrise.',
        statement: 'Rain outside, lo-fi in one ear, and zero urge to check email until sunrise.',
        backdropGradient: ['#0D0D11', '#0B0B0E', '#09090B'],
      },
      // Drop 3: Photo + Light Caption (Layout B: full-bleed photo with crisp bottom caption)
      {
        id: 'vibe-3',
        kind: 'photo',
        mediaType: 'photo',
        author: {
          handle: '@maya.desk',
          initials: 'MD',
          avatarColor: '#10B981',
          city: 'Tokyo',
        },
        timeAgo: '14m ago',
        sparks: 1044,
        views: 9400,
        caption:
          'Pour-over cooling beside the paper notebook while the quiet morning sun finally clears the window edge and hits the wooden counter.',
        imageUrl:
          'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1080&q=80',
        mediaUrl:
          'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#221811', '#130E0B', '#09090B'],
      },
      // Drop 4: Long Multi-Paragraph Post (Layout A Long: 14+ lines triggering Read more + Full Reading View)
      {
        id: 'vibe-4',
        kind: 'story_text',
        author: {
          handle: '@rafiq.notes',
          initials: 'RN',
          avatarColor: '#F59E0B',
          city: 'Dhaka',
        },
        timeAgo: '21m ago',
        sparks: 1475,
        views: 13800,
        title: 'Dhaka at 6 AM belongs to early risers',
        text:
          'Before traffic wakes up, the tea stall on the corner already has steam rising above the kettle. Two rickshaw pullers debate last night’s final over while the streetlamps flicker off one by one along the wet asphalt.\n\nMost of the day this road sounds like urgency. Horns, brakes, delivery bikes weaving between buses, everyone late for somewhere slightly across town. But for forty quiet minutes right after fajr, the whole neighborhood breathes at human speed.\n\nYou can hear sparrows in the rain tree above the gate, the clink of thick glass cups being rinsed in warm water, and the soft hum of shutters rolling up for morning bread. Nothing feels curated or loud — it just reminds you why starting slow changes the rest of the day.',
        statement:
          'Before traffic wakes up, the tea stall on the corner already has steam rising above the kettle. Two rickshaw pullers debate cricket scores while the streetlamps click off one by one.',
        backdropGradient: ['#0D0D11', '#0B0B0E', '#09090B'],
      },
      // Drop 5: Status Text + Attached Photo (Layout C: 4 lines of text + rounded attached photo frame)
      {
        id: 'vibe-6',
        kind: 'photo',
        mediaType: 'photo',
        author: {
          handle: '@farhan.ux',
          initials: 'FU',
          avatarColor: '#8B5CF6',
          city: 'Dhaka',
        },
        timeAgo: '25m ago',
        sparks: 1128,
        views: 9600,
        text:
          'Cleared every tab except one wireframe file, brewed black tea, and switched the monitor lamp to warm tungsten. Funny how quiet a desk feels once you stop treating every slack ping like an emergency.\n\nJust shipping slowly tonight with the rain tapping on the balcony grill.',
        imageUrl:
          'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1080&q=80',
        mediaUrl:
          'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#0D0D11', '#0B0B0E', '#09090B'],
      },
      // Drop 6: Status Text + Attached 10s Reel (Layout C: text + inline Reel frame with 0:10 badge)
      {
        id: 'vibe-7',
        kind: 'reel',
        mediaType: 'reel',
        videoDurationSec: 10,
        author: {
          handle: '@aranya.v',
          initials: 'AV',
          avatarColor: '#10B981',
          city: 'Dhaka',
        },
        timeAgo: '30m ago',
        sparks: 984,
        views: 8900,
        text:
          'Stepped onto the terrace for ten seconds between sprint reviews because the sunset turned the concrete pink and gold.\n\nNo filters, just wind and street noise floating up from six floors below.',
        imageUrl:
          'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=1080&q=80',
        mediaUrl:
          'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#0D0D11', '#0B0B0E', '#09090B'],
      },
      // Drop 7: Full-Bleed Reel (Layout B without caption — clean full-bleed motion)
      {
        id: 'vibe-5',
        kind: 'reel',
        mediaType: 'reel',
        videoDurationSec: 10,
        author: {
          handle: '@kenji.cuts',
          initials: 'KC',
          avatarColor: '#EC4899',
          city: 'Seoul',
        },
        timeAgo: '33m ago',
        sparks: 912,
        views: 8700,
        imageUrl:
          'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1080&q=80',
        mediaUrl:
          'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#261310', '#140C0B', '#09090B'],
      },
    ],
  },

  // Vertical CTA #2: Dedicated Reel Channel
  {
    id: 'cta-city',
    numericId: '48392017',
    title: '10-SEC CITY VIEW',
    category: 'City',
    architectHandle: '@mateo_v',
    // ULTRA-URGENT FLASH: watch 00:00:45 hit 00:00:00 and lock out drops live
    isFlash: true,
    expiresAt: Date.now() + 45000,
    lastContributionAt: Date.now(),
    formatRule: 'Reel',
    baseDropsCount: 11400,
    tunedInCount: 4100,
    totalDropsLabel: '11.4k drops',
    heroActionLabel: '10-SEC CITY VIEW',
    baseMomentumCount: 22,
    momentumText: '🔥 22 people dropped in the last 5m',
    trendingRank: 2,
    freshRank: 3,
    drops: [
      {
        id: 'city-1',
        kind: 'reel',
        videoDurationSec: 10,
        author: {
          handle: '@aranya.v',
          initials: 'AV',
          avatarColor: '#FF4F2B',
          city: 'Dhaka',
        },
        timeAgo: '4m ago',
        sparks: 1510,
        views: 14100,
        imageUrl:
          'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#1C171C', '#110F13', '#09090B'],
      },
      // Pre-seeded Permanent Story Drop #3: 4 frames starting with a Text cover slide
      {
        id: 'city-story-1',
        kind: 'story',
        mediaType: 'story',
        author: {
          handle: '@kabir.lens',
          initials: 'KL',
          avatarColor: '#8B5CF6',
          city: 'Chattogram',
        },
        timeAgo: '9m ago',
        sparks: 1295,
        views: 11400,
        backdropGradient: ['#10131C', '#0C0D12', '#09090B'],
        storyFrames: [
          {
            id: 'city-story-1-f1',
            kind: 'text',
            text: 'Four frames from a 20-minute walk across the harbor before dusk.',
            durationMs: 5000,
          },
          {
            id: 'city-story-1-f2',
            kind: 'photo',
            mediaUrl:
              'https://images.unsplash.com/photo-1449824913935-59a10b8d2000?auto=format&fit=crop&w=1080&q=80',
            text: 'Downtown canyon catching the last amber light.',
            durationMs: 5000,
          },
          {
            id: 'city-story-1-f3',
            kind: 'photo',
            mediaUrl:
              'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=1080&q=80',
            text: 'Bridges lighting up along the river bend.',
            durationMs: 5000,
          },
          {
            id: 'city-story-1-f4',
            kind: 'text',
            text: 'Every city has a 15-minute window where nobody looks hurried.',
            durationMs: 5000,
          },
        ],
      },
      // Pre-seeded Drop #2 for @you: Reel in 10-SEC CITY VIEW (0:10 · ⚡ 628 · 4.8k views)
      {
        id: 'city-you-1',
        kind: 'reel',
        videoDurationSec: 10,
        author: YOU_AUTHOR,
        timeAgo: '19m ago',
        sparks: 628,
        views: 4800,
        imageUrl:
          'https://images.unsplash.com/photo-1444723121867-7a241cacace9?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#121826', '#0C101A', '#09090B'],
      },
      {
        id: 'city-2',
        kind: 'reel',
        videoDurationSec: 10,
        author: {
          handle: '@saad.port',
          initials: 'SP',
          avatarColor: '#0EA5E9',
          city: 'Chattogram',
        },
        timeAgo: '13m ago',
        sparks: 1094,
        views: 9800,
        imageUrl:
          'https://images.unsplash.com/photo-1514565131-fce0801e5785?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#111828', '#0C101A', '#09090B'],
      },
      {
        id: 'city-3',
        kind: 'reel',
        videoDurationSec: 10,
        author: {
          handle: '@riya.hills',
          initials: 'RH',
          avatarColor: '#10B981',
          city: 'Sylhet',
        },
        timeAgo: '24m ago',
        sparks: 940,
        views: 8300,
        imageUrl:
          'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#0D211B', '#0A1310', '#09090B'],
      },
      {
        id: 'city-4',
        kind: 'reel',
        videoDurationSec: 10,
        author: {
          handle: '@zayn.coast',
          initials: 'ZC',
          avatarColor: '#F59E0B',
          city: "Cox's Bazar",
        },
        timeAgo: '38m ago',
        sparks: 865,
        views: 7600,
        imageUrl:
          'https://images.unsplash.com/photo-1505118380757-91f5f5632de0?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#0E222A', '#0A1318', '#09090B'],
      },
      // Open Format variety inside a Reel-led Loom
      {
        id: 'city-mixed-photo',
        kind: 'photo',
        author: {
          handle: '@imran.frames',
          initials: 'IF',
          avatarColor: '#10B981',
          city: 'Chattogram',
        },
        timeAgo: '46m ago',
        sparks: 724,
        views: 6500,
        imageUrl:
          'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#101B26', '#0A1018', '#09090B'],
      },
      {
        id: 'city-mixed-status',
        kind: 'text_status',
        author: {
          handle: '@mehedi.words',
          initials: 'MW',
          avatarColor: '#8B5CF6',
          city: 'Dhaka',
        },
        timeAgo: '58m ago',
        sparks: 611,
        views: 5400,
        moodPill: '🌆 Skyline Mood',
        statement: 'Rooftop air, traffic below, and a skyline that never looks finished.',
        backdropGradient: ['#151331', '#0C0B1B', '#09090B'],
      },
      {
        id: 'city-mixed-story',
        kind: 'story_text',
        author: {
          handle: '@tahsan.notes',
          initials: 'TN',
          avatarColor: '#F59E0B',
          city: 'Sylhet',
        },
        timeAgo: '1h ago',
        sparks: 558,
        views: 4900,
        headline: 'THE CITY AFTER RAIN',
        readTimeLabel: '10s read',
        statement:
          'The pavement smells like earth again. Street vendors wipe down their carts while the last shower drips off the awning. For ten quiet minutes the whole city feels like it is breathing out.',
        backdropGradient: ['#1B1420', '#100C14', '#09090B'],
      },
    ],
  },

  // Vertical CTA #3: Dedicated Text Status Channel
  {
    id: 'cta-status',
    numericId: '73910428',
    title: 'CURRENT STATUS IN 1 LINE',
    category: 'Lifestyle',
    architectHandle: '@nadia',
    // EXPIRED FLASH: immediate locked archive state on load
    isFlash: true,
    expiresAt: Date.now() - 60000,
    formatRule: 'Text Status',
    baseDropsCount: 15100,
    tunedInCount: 3900,
    totalDropsLabel: '15.1k drops',
    heroActionLabel: 'CURRENT STATUS IN 1 LINE',
    baseMomentumCount: 29,
    momentumText: '🔥 29 people dropped in the last 5m',
    trendingRank: 3,
    freshRank: 1,
    drops: [
      {
        id: 'st-1',
        kind: 'text_status',
        author: {
          handle: '@omar.dev',
          initials: 'OD',
          avatarColor: '#FF4F2B',
          city: 'Dhaka',
        },
        timeAgo: '1m ago',
        sparks: 1620,
        views: 15200,
        moodPill: '⚡ Current Status',
        statement: 'Shipping one clean feature before dinner and turning off Slack.',
        backdropGradient: ['#33130C', '#1A0C0A', '#09090B'],
      },
      // Pre-seeded Drop #3 for @you: Text Status in CURRENT STATUS IN 1 LINE (⚡ 195 · 980 views)
      {
        id: 'st-you-1',
        kind: 'text_status',
        author: YOU_AUTHOR,
        timeAgo: '14m ago',
        sparks: 195,
        views: 980,
        moodPill: '☕ 2 AM Thought',
        statement:
          'Midnight playlist on loop while turning half-baked sketches into something real.',
        backdropGradient: ['#34120B', '#1A0B09', '#09090B'],
      },
      {
        id: 'st-2',
        kind: 'text_status',
        author: {
          handle: '@claire.m',
          initials: 'CM',
          avatarColor: '#14B8A6',
          city: 'Montreal',
        },
        timeAgo: '9m ago',
        sparks: 1180,
        views: 10400,
        moodPill: '🌧️ Rainy Mood',
        statement: 'Watching thunder roll over the skyline with hot ginger tea.',
        backdropGradient: ['#0B2629', '#091518', '#09090B'],
      },
      {
        id: 'st-3',
        kind: 'text_status',
        author: {
          handle: '@sara.pm',
          initials: 'SP',
          avatarColor: '#EC4899',
          city: 'Dhaka',
        },
        timeAgo: '18m ago',
        sparks: 980,
        views: 8900,
        moodPill: '🔥 Hot Take',
        statement: 'Deleted five productivity apps and suddenly got everything done.',
        backdropGradient: ['#300F1E', '#180B12', '#09090B'],
      },
      {
        id: 'st-4',
        kind: 'text_status',
        author: {
          handle: '@kai.night',
          initials: 'KN',
          avatarColor: '#8B5CF6',
          city: 'Seoul',
        },
        timeAgo: '31m ago',
        sparks: 842,
        views: 7400,
        moodPill: '🌙 Late Night',
        statement: 'Walking home with headphones after midnight feels like cinema.',
        backdropGradient: ['#191438', '#0F0D1F', '#09090B'],
      },
      // Open Format variety inside a Status-led Loom
      {
        id: 'st-mixed-reel',
        kind: 'reel',
        videoDurationSec: 10,
        author: {
          handle: '@fahim.cuts',
          initials: 'FC',
          avatarColor: '#EC4899',
          city: 'Dhaka',
        },
        timeAgo: '43m ago',
        sparks: 792,
        views: 7100,
        imageUrl:
          'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#2A1324', '#150C14', '#09090B'],
      },
      {
        id: 'st-mixed-photo',
        kind: 'photo',
        author: {
          handle: '@ritu.lens',
          initials: 'RL',
          avatarColor: '#10B981',
          city: 'Chattogram',
        },
        timeAgo: '56m ago',
        sparks: 663,
        views: 5800,
        imageUrl:
          'https://images.unsplash.com/photo-1500534314209-a25ddb2bd429?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#1A1726', '#0F0D16', '#09090B'],
      },
      {
        id: 'st-mixed-story',
        kind: 'story_text',
        author: {
          handle: '@zuba.irah',
          initials: 'ZI',
          avatarColor: '#3B82F6',
          city: 'Dhaka',
        },
        timeAgo: '1h ago',
        sparks: 540,
        views: 4700,
        headline: 'ONE LINE, WHOLE DAY',
        readTimeLabel: '10s read',
        statement:
          'A single honest sentence can hold more of a day than a hundred polished photos. Write the line first — the rest of the story usually follows quietly behind it.',
        backdropGradient: ['#23112B', '#120B16', '#09090B'],
      },
    ],
  },

  // Vertical CTA #4: Dedicated Photo Channel (Pre-seeded Architected Loom #1 for @you)
  {
    id: 'cta-workspace',
    numericId: '56284913',
    title: 'SHOW YOUR WORKSPACE',
    instruction: 'Keep it real — no cleaning up first!',
    category: 'Lifestyle',
    architectHandle: '@you',
    // ARCHITECT PRESSURE: cooling Loom visible immediately in Own Profile + Grid
    pulseStatus: 'cooling',
    lastContributionAt: Date.now() - 3 * 3600000,
    formatRule: 'Photo',
    baseDropsCount: 14200,
    baseViewsCount: 13000,
    tunedInCount: 4800,
    totalDropsLabel: '14.2k drops',
    heroActionLabel: 'SHOW YOUR WORKSPACE',
    baseMomentumCount: 24,
    momentumText: '🔥 24 people dropped in the last 5m',
    trendingRank: 4,
    freshRank: 5,
    drops: [
      // Pre-seeded Drop #1 for @you: Photo in SHOW YOUR WORKSPACE (⚡ 412 · 2.1k views)
      {
        id: 'ws-you-1',
        kind: 'photo',
        author: YOU_AUTHOR,
        timeAgo: '9m ago',
        sparks: 412,
        views: 2100,
        imageUrl:
          'https://images.unsplash.com/photo-1547082299-de196ea013d6?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#19181F', '#111015', '#09090B'],
        comments: [
          {
            id: 'cm-wsyou-1',
            authorHandle: '@farhan.brew',
            authorName: 'Farhan Tanzeem',
            authorAvatar:
              'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=640&q=80',
            text: 'Warm desk lamp plus dark IDE is unbeatable after 10 PM.',
            sparksCount: 15,
            createdAt: '4m',
          },
        ],
      },
      // Pre-seeded Permanent Story Drop #2 for @you: 3 frames (Photo + Text + Photo)
      {
        id: 'ws-story-1',
        kind: 'story',
        mediaType: 'story',
        author: YOU_AUTHOR,
        timeAgo: '14m ago',
        sparks: 642,
        views: 4900,
        mediaUrl:
          'https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=1080&q=80',
        imageUrl:
          'https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#171920', '#0F1014', '#09090B'],
        storyFrames: [
          {
            id: 'ws-story-1-f1',
            kind: 'photo',
            mediaUrl:
              'https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=1080&q=80',
            text: 'Morning setup before the standup chaos starts.',
            durationMs: 5000,
          },
          {
            id: 'ws-story-1-f2',
            kind: 'text',
            text: 'Rule for today: close 14 stale tabs and finish the one flow that actually ships.',
            durationMs: 5000,
          },
          {
            id: 'ws-story-1-f3',
            kind: 'photo',
            mediaUrl:
              'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1080&q=80',
            text: 'Quiet corner studio at 11 PM.',
            durationMs: 5000,
          },
        ],
        comments: [
          {
            id: 'cm-wsstory-1',
            authorHandle: '@sadia.dhaka',
            authorName: 'Sadia Afrin',
            authorAvatar:
              'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=640&q=80',
            text: 'Same exact warm lamp vibe from my desk tonight.',
            mediaType: 'photo',
            mediaUrl:
              'https://images.unsplash.com/photo-1499951360447-b19be8fe80f5?auto=format&fit=crop&w=1080&q=80',
            sparksCount: 19,
            createdAt: '28m',
          },
          {
            id: 'cm-wsstory-2',
            authorHandle: '@omar.dev',
            authorName: 'Omar Faruk',
            authorAvatar:
              'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=640&q=80',
            text: 'Clean framing on slide 2',
            sparksCount: 11,
            createdAt: '1h',
          },
        ],
      },
      // Pre-seeded Demo Video #1: Standalone 16:9 Landscape Video (1:24) + light 1-line caption
      {
        id: 'ws-video-1',
        kind: 'video',
        mediaType: 'video',
        durationSec: 84,
        videoDurationSec: 84,
        aspectRatio: 16 / 9,
        author: {
          handle: '@nadia.lens',
          initials: 'NL',
          avatarColor: '#3B82F6',
          city: 'Dhaka',
        },
        timeAgo: '6m ago',
        sparks: 1185,
        views: 9400,
        caption: 'Unedited 84s studio desk walkaround before packing up for the weekend.',
        imageUrl:
          'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1280&h=720&q=80',
        mediaUrl:
          'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1280&h=720&q=80',
        backdropGradient: ['#131823', '#0D1017', '#09090B'],
      },
      {
        id: 'ws-1',
        kind: 'photo',
        mediaType: 'photo',
        author: {
          handle: '@farhan.ux',
          initials: 'FU',
          avatarColor: '#FF4F2B',
          city: 'Dhaka',
        },
        timeAgo: '3m ago',
        sparks: 1248,
        views: 11800,
        caption: 'Dual monitor build check before lunch — sketchpad still out.',
        imageUrl:
          'https://images.unsplash.com/photo-1593062096033-9a26b09da705?auto=format&fit=crop&w=1080&q=80',
        mediaUrl:
          'https://images.unsplash.com/photo-1593062096033-9a26b09da705?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#1C1917', '#111115', '#09090B'],
      },
      {
        id: 'ws-2',
        kind: 'photo',
        author: {
          handle: '@sora_builds',
          initials: 'SB',
          avatarColor: '#3B82F6',
          city: 'Tokyo',
        },
        timeAgo: '11m ago',
        sparks: 984,
        views: 9200,
        imageUrl:
          'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#172030', '#10141D', '#09090B'],
      },
      {
        id: 'ws-3',
        kind: 'photo',
        author: {
          handle: '@lena.studio',
          initials: 'LS',
          avatarColor: '#10B981',
          city: 'Berlin',
        },
        timeAgo: '26m ago',
        sparks: 742,
        views: 6800,
        imageUrl:
          'https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#1E1B18', '#121110', '#09090B'],
      },
      {
        id: 'ws-4',
        kind: 'photo',
        author: {
          handle: '@devon.type',
          initials: 'DT',
          avatarColor: '#F59E0B',
          city: 'Brooklyn',
        },
        timeAgo: '42m ago',
        sparks: 615,
        views: 5600,
        imageUrl:
          'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#1A131E', '#110E14', '#09090B'],
      },
      // Open Format variety inside a Photo-led Loom
      {
        id: 'ws-mixed-reel',
        kind: 'reel',
        videoDurationSec: 9,
        author: {
          handle: '@milon.moves',
          initials: 'MM',
          avatarColor: '#EC4899',
          city: 'Dhaka',
        },
        timeAgo: '51m ago',
        sparks: 868,
        views: 7900,
        imageUrl:
          'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#151A27', '#0C101A', '#09090B'],
      },
      {
        id: 'ws-mixed-status',
        kind: 'text_status',
        author: {
          handle: '@anika.builds',
          initials: 'AB',
          avatarColor: '#8B5CF6',
          city: 'Berlin',
        },
        timeAgo: '1h ago',
        sparks: 705,
        views: 6200,
        moodPill: '⚡ Desk Energy',
        statement: 'Two monitors, one cold coffee, and a tab list that refuses to end.',
        backdropGradient: ['#1D1230', '#100B1A', '#09090B'],
      },
      {
        id: 'ws-mixed-story',
        kind: 'story_text',
        author: {
          handle: '@refat.essays',
          initials: 'RE',
          avatarColor: '#F59E0B',
          city: 'Dhaka',
        },
        timeAgo: '1h ago',
        sparks: 592,
        views: 5100,
        headline: 'THE DESK TELLS THE TRUTH',
        readTimeLabel: '10s read',
        statement:
          'A messy desk is not a failure of discipline. It is a record of every half-finished idea someone was brave enough to start. Clean spaces photograph well; lived-in ones actually teach you something.',
        backdropGradient: ['#22160F', '#120D0A', '#09090B'],
      },
    ],
  },

  // Vertical CTA #5: Dedicated Story / Opinion Channel (Pre-seeded Demo: Followers-only dropping by @sara_dev)
  {
    id: 'cta-opinion',
    numericId: '89421605',
    title: 'UNPOPULAR OPINION',
    category: 'Opinion',
    architectHandle: '@sara_dev',
    dropAccess: 'followers',
    formatRule: 'Story Text',
    baseDropsCount: 18900,
    tunedInCount: 5400,
    totalDropsLabel: '18.9k drops',
    heroActionLabel: 'UNPOPULAR OPINION',
    baseMomentumCount: 33,
    momentumText: '🔥 33 people dropped in the last 5m',
    trendingRank: 5,
    freshRank: 4,
    drops: [
      {
        id: 'op-1',
        kind: 'story_text',
        author: {
          handle: '@omar.codes',
          initials: 'OC',
          avatarColor: '#FF4F2B',
          city: 'Dhaka',
        },
        timeAgo: '1m ago',
        sparks: 1940,
        views: 17600,
        title: 'Posting without hashtags forces real voice',
        text:
          'Posting without hashtags forces ideas to stand on their own merit instead of chasing algorithm keywords. When every contribution belongs to one shared prompt, context replaces clutter and real voices actually surface.\n\nMost social feeds make you audition in front of strangers with fifteen screaming tags just to earn two seconds of attention. Inside a focused collection, a quiet three-sentence observation carries just as much weight as a studio video.\n\nAnd honestly, people write much better when they stop performing for reach and start answering a concrete question honestly. Even ten thoughtful replies beat ten thousand empty impressions every single night.',
        statement:
          'Posting without hashtags forces ideas to stand on their own merit instead of chasing algorithm keywords.',
        backdropGradient: ['#0D0D11', '#0B0B0E', '#09090B'],
      },
      // Pre-seeded Drop #4 for @you: Long Editorial Post in UNPOPULAR OPINION (⚡ 340 · 1.9k views)
      {
        id: 'op-you-1',
        kind: 'story_text',
        author: YOU_AUTHOR,
        timeAgo: '22m ago',
        sparks: 340,
        views: 1900,
        title: 'Ship before it feels ready',
        text:
          'Waiting for every pixel to feel flawless is just procrastination wearing nicer clothes. Put the rough draft in front of real people, listen closely to what makes them pause, and refine it out in the open.\n\nHalf the features builders agonize over for three weeks never matter once someone holds the app on a bus with one hand. What matters is the first five seconds of clarity — does the screen make sense without a manual?\n\nOnce you ship the honest v1, feedback stops being hypothetical and turns into exact muscle memory.',
        statement:
          'Waiting for every pixel to feel flawless is just procrastination in nicer clothes. Put the rough draft in front of real people and refine it in public.',
        backdropGradient: ['#0D0D11', '#0B0B0E', '#09090B'],
      },
      {
        id: 'op-2',
        kind: 'story_text',
        author: {
          handle: '@claire.notes',
          initials: 'CN',
          avatarColor: '#3B82F6',
          city: 'Montreal',
        },
        timeAgo: '8m ago',
        sparks: 1455,
        views: 12900,
        headline: 'WHY SLOW BEATS LOUD',
        readTimeLabel: '12s read',
        statement:
          'Morning routine checklists peaked years ago. Doing one weird creative experiment at 11 PM teaches you more than optimizing every minute on a calendar. Night-owl builders deserve tools built for calm focus.',
        backdropGradient: ['#0D182C', '#0B101C', '#09090B'],
      },
      {
        id: 'op-3',
        kind: 'story_text',
        author: {
          handle: '@arjun.m',
          initials: 'AM',
          avatarColor: '#10B981',
          city: 'Bengaluru',
        },
        timeAgo: '17m ago',
        sparks: 1189,
        views: 10200,
        headline: 'PERSONALITY OVER POLISH',
        readTimeLabel: '10s read',
        statement:
          'Most consumer apps feel sterile because teams strip away personality before removing friction. Slightly raw snapshots from real life carry ten times more warmth than overly staged studio feeds.',
        backdropGradient: ['#091E18', '#091210', '#09090B'],
      },
      {
        id: 'op-4',
        kind: 'story_text',
        author: {
          handle: '@hana.k',
          initials: 'HK',
          avatarColor: '#A855F7',
          city: 'Melbourne',
        },
        timeAgo: '29m ago',
        sparks: 912,
        views: 8100,
        headline: 'BEYOND COMMENT WARS',
        readTimeLabel: '15s read',
        statement:
          'Endless comment threads rarely make a post better. Seeing twenty different people answer the exact same prompt with their own frame, voice, or perspective turns consumption into a living mosaic.',
        backdropGradient: ['#1E1029', '#110B16', '#09090B'],
      },
      // Open Format variety inside a Story-led Loom
      {
        id: 'op-mixed-photo',
        kind: 'photo',
        author: {
          handle: '@sadiqa.lens',
          initials: 'SL',
          avatarColor: '#EC4899',
          city: 'Dhaka',
        },
        timeAgo: '41m ago',
        sparks: 801,
        views: 7200,
        imageUrl:
          'https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#1C161F', '#100D14', '#09090B'],
      },
      {
        id: 'op-mixed-reel',
        kind: 'reel',
        videoDurationSec: 10,
        author: {
          handle: '@rakin.cuts',
          initials: 'RC',
          avatarColor: '#0EA5E9',
          city: 'Chattogram',
        },
        timeAgo: '53m ago',
        sparks: 714,
        views: 6300,
        imageUrl:
          'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#15182A', '#0C0E18', '#09090B'],
      },
      {
        id: 'op-mixed-status',
        kind: 'text_status',
        author: {
          handle: '@utho.h',
          initials: 'UH',
          avatarColor: '#10B981',
          city: 'Dhaka',
        },
        timeAgo: '1h ago',
        sparks: 606,
        views: 5300,
        moodPill: '🔥 Hot Take',
        statement: 'Being early is overrated. Being honest about the messy middle is the whole point.',
        backdropGradient: ['#2B120E', '#160B09', '#09090B'],
      },
    ],
  },

  // Pre-seeded Architected Loom #2 for @you: LATE NIGHT COFFEE (Mixed · 3.8k drops · 11.2k views)
  {
    id: 'cta-coffee',
    numericId: '31749286',
    title: 'LATE NIGHT COFFEE',
    instruction: 'Desk cup, café vibe, or 2 AM pour.',
    category: 'Lifestyle',
    architectHandle: '@you',
    pulseStatus: 'hot',
    lastContributionAt: Date.now() - 8 * 60000,
    // Evergreen + 1 spot left: one Quick Drop hits the cap -> live Loom Full lockout.
    maxDrops: 3801,
    formatRule: 'Mixed',
    baseDropsCount: 3800,
    baseViewsCount: 4500,
    tunedInCount: 1280,
    totalDropsLabel: '3.8k drops',
    heroActionLabel: 'LATE NIGHT COFFEE',
    baseMomentumCount: 18,
    momentumText: '🔥 18 people dropped in the last 5m',
    trendingRank: 6,
    freshRank: 6,
    // Seeded demo lineage: spun from a comment on @tarik.lens's vibe-1 Drop.
    drops: [
      // Pre-seeded Drop #5 for @you: Photo in LATE NIGHT COFFEE (⚡ 276 · 1.4k views)
      {
        id: 'coffee-you-1',
        kind: 'photo',
        author: YOU_AUTHOR,
        timeAgo: '24m ago',
        sparks: 276,
        views: 1400,
        imageUrl:
          'https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#231712', '#130D0B', '#09090B'],
      },
      // Pre-seeded Demo Video #3 for @you: 16:9 Video (0:52) so Profile -> My Drops displays a Video tile immediately
      {
        id: 'coffee-you-video-1',
        kind: 'video',
        mediaType: 'video',
        durationSec: 52,
        videoDurationSec: 52,
        aspectRatio: 16 / 9,
        author: YOU_AUTHOR,
        timeAgo: '14m ago',
        sparks: 312,
        views: 1850,
        caption: 'Slow midnight pour-over walkthrough in one uncut wide take.',
        imageUrl:
          'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1280&h=720&q=80',
        mediaUrl:
          'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1280&h=720&q=80',
        backdropGradient: ['#211711', '#120E0B', '#09090B'],
      },
      {
        id: 'coffee-2',
        kind: 'reel',
        videoDurationSec: 9,
        author: {
          handle: '@nadia.vibe',
          initials: 'NV',
          avatarColor: '#3B82F6',
          city: 'Dhaka',
        },
        timeAgo: '37m ago',
        sparks: 492,
        views: 3100,
        imageUrl:
          'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#131826', '#0C0F18', '#09090B'],
      },
      {
        id: 'coffee-3',
        kind: 'text_status',
        author: {
          handle: '@omar.codes',
          initials: 'OC',
          avatarColor: '#10B981',
          city: 'Dhaka',
        },
        timeAgo: '52m ago',
        sparks: 318,
        views: 2200,
        moodPill: '🌙 Midnight Pour',
        statement:
          'Oat flat white at 1:40 AM while polishing dark mode gradients.',
        backdropGradient: ['#231610', '#140D0B', '#09090B'],
      },
      {
        id: 'coffee-4',
        kind: 'story_text',
        author: {
          handle: '@nayem.notes',
          initials: 'NN',
          avatarColor: '#A855F7',
          city: 'Dhaka',
        },
        timeAgo: '1h ago',
        sparks: 284,
        views: 1900,
        headline: 'THE 2 AM CUP',
        readTimeLabel: '10s read',
        statement:
          'Nobody makes better decisions at 2 AM, but everybody makes more interesting ones. The sip is less about caffeine and more about giving your last idea five more minutes.',
        backdropGradient: ['#1C1228', '#100B16', '#09090B'],
      },
    ],
  },

  // Pre-seeded Architected Loom #3 for @you: 1-LINE LIFE LESSON (Text Status · 920 drops · 2.7k views)
  {
    id: 'cta-lesson',
    numericId: '64501839',
    title: '1-LINE LIFE LESSON',
    instruction: 'One honest sentence you learned the hard way.',
    category: 'Opinion',
    architectHandle: '@you',
    pulseStatus: 'steady',
    lastContributionAt: Date.now() - 26 * 3600000,
    // Pre-seeded full evergreen Loom -> "Full · 920/920" visible immediately.
    maxDrops: 920,
    formatRule: 'Text Status',
    baseDropsCount: 920,
    baseViewsCount: 0,
    tunedInCount: 410,
    totalDropsLabel: '920 drops',
    heroActionLabel: '1-LINE LIFE LESSON',
    baseMomentumCount: 14,
    momentumText: '🔥 14 people dropped in the last 5m',
    trendingRank: 7,
    freshRank: 7,
    // Seeded demo lineage: spun from a comment on @omar.dev's st-1 Drop.
    drops: [
      {
        id: 'lesson-1',
        kind: 'text_status',
        author: {
          handle: '@maya.writes',
          initials: 'MW',
          avatarColor: '#8B5CF6',
          city: 'Toronto',
        },
        timeAgo: '15m ago',
        sparks: 540,
        views: 1450,
        moodPill: '💡 Hard Truth',
        statement:
          'Say no to good commitments early so you still have energy when a great one arrives.',
        backdropGradient: ['#1E123B', '#110C22', '#09090B'],
      },
      {
        id: 'lesson-2',
        kind: 'text_status',
        author: {
          handle: '@tariq.dev',
          initials: 'TD',
          avatarColor: '#14B8A6',
          city: 'Dhaka',
        },
        timeAgo: '44m ago',
        sparks: 418,
        views: 1250,
        moodPill: '⚡ Focus',
        statement:
          'Consistency outperforms raw talent on every timeline longer than ninety days.',
        backdropGradient: ['#0B272B', '#091618', '#09090B'],
      },
      {
        id: 'lesson-3',
        kind: 'photo',
        author: {
          handle: '@mim.lens',
          initials: 'ML',
          avatarColor: '#F59E0B',
          city: 'Dhaka',
        },
        timeAgo: '1h ago',
        sparks: 362,
        views: 1080,
        imageUrl:
          'https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#1B1712', '#100D0A', '#09090B'],
      },
      {
        id: 'lesson-4',
        kind: 'reel',
        videoDurationSec: 10,
        author: {
          handle: '@shafiq.cuts',
          initials: 'SC',
          avatarColor: '#EC4899',
          city: 'Sylhet',
        },
        timeAgo: '2h ago',
        sparks: 298,
        views: 940,
        imageUrl:
          'https://images.unsplash.com/photo-1490750967868-88aa4486c946?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#241227', '#130B15', '#09090B'],
      },
      {
        id: 'lesson-5',
        kind: 'story_text',
        author: {
          handle: '@priya.writes',
          initials: 'PW',
          avatarColor: '#3B82F6',
          city: 'Chattogram',
        },
        timeAgo: '2h ago',
        sparks: 244,
        views: 820,
        headline: 'LEARN IT, THEN UNLEARN IT',
        readTimeLabel: '10s read',
        statement:
          'Every hard-earned rule is temporary. The lesson that helped you ship last year might be the one quietly blocking the idea you have today.',
        backdropGradient: ['#121A2B', '#0A0E18', '#09090B'],
      },
    ],
  },

  // Vertical CTA #8: Pre-seeded Demo Loom for Invite-Only ('selected') Drop Access Control
  {
    id: 'cta-studio',
    numericId: '92847153',
    title: 'LATE NIGHT STUDIO',
    instruction: 'Trusted night-owl collaborators only — everyone welcome to watch.',
    category: 'Lifestyle',
    architectHandle: '@maya.desk',
    dropAccess: 'selected',
    allowedDroppers: ['@nadia', '@tanvir', '@maya.ux'],
    formatRule: 'Mixed',
    baseDropsCount: 640,
    tunedInCount: 1920,
    totalDropsLabel: '640 drops',
    heroActionLabel: 'LATE NIGHT STUDIO',
    baseMomentumCount: 12,
    momentumText: '🔒 12 studio drops in the last hour',
    trendingRank: 8,
    freshRank: 8,
    drops: [
      {
        id: 'studio-1',
        kind: 'photo',
        author: {
          handle: '@maya.ux',
          initials: 'MU',
          avatarColor: '#EC4899',
          city: 'Tokyo',
        },
        timeAgo: '9m ago',
        sparks: 418,
        views: 3100,
        imageUrl:
          'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#211528', '#120D16', '#09090B'],
      },
      {
        id: 'studio-2',
        kind: 'reel',
        videoDurationSec: 10,
        author: {
          handle: '@tanvir',
          initials: 'TN',
          avatarColor: '#3B82F6',
          city: 'Dhaka',
        },
        timeAgo: '26m ago',
        sparks: 342,
        views: 2700,
        imageUrl:
          'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1080&q=80',
        backdropGradient: ['#101829', '#0B0E18', '#09090B'],
      },
      {
        id: 'studio-3',
        kind: 'text_status',
        author: {
          handle: '@nadia',
          initials: 'NK',
          avatarColor: '#F59E0B',
          city: 'Dhaka',
        },
        timeAgo: '48m ago',
        sparks: 265,
        views: 1950,
        moodPill: '🎛️ Studio Hour',
        statement:
          'Desk lamp on warm 2700K, prototype build running, and zero notifications until dawn.',
        backdropGradient: ['#26180F', '#140E0B', '#09090B'],
      },
    ],
  },
];

export function getChannelsForTab(
  tab: FeedTab,
  source: CtaChannel[] = CTA_CHANNELS,
  tunedInIds: string[] = [],
  followedCreators: string[] = [],
): CtaChannel[] {
  if (tab === 'tuned_in') {
    const tunedSet = new Set(tunedInIds);
    const followedSet = new Set(followedCreators);
    return source
      .filter(
        (ch) => tunedSet.has(ch.id) || followedSet.has(ch.architectHandle),
      )
      .sort((a, b) => a.trendingRank - b.trendingRank);
  }
  return [...source].sort((a, b) =>
    tab === 'trending' ? a.trendingRank - b.trendingRank : a.freshRank - b.freshRank,
  );
}
