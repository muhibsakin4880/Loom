import { MockCaptureOption } from '../types/loom';

export const PHOTO_LENS_SCENES: Record<'rear' | 'front', MockCaptureOption> = {
  rear: {
    id: 'lens-rear-1',
    label: 'Live Lens · 1x',
    imageUrl:
      'https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=1080&q=80',
    backdropGradient: ['#1E1916', '#121011', '#09090B'],
  },
  front: {
    id: 'lens-front-1',
    label: 'Front Lens · 1x',
    imageUrl:
      'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1080&q=80',
    backdropGradient: ['#131B29', '#0E121A', '#09090B'],
  },
};

export const PHOTO_GALLERY_OPTIONS: MockCaptureOption[] = [
  {
    id: 'gal-1',
    label: 'Desk Glow',
    imageUrl:
      'https://images.unsplash.com/photo-1486312338219-ce68d2c6f44d?auto=format&fit=crop&w=1080&q=80',
    backdropGradient: ['#1C1A17', '#111114', '#09090B'],
  },
  {
    id: 'gal-2',
    label: 'Late Studio',
    imageUrl:
      'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=1080&q=80',
    backdropGradient: ['#171B26', '#101218', '#09090B'],
  },
  {
    id: 'gal-3',
    label: 'Morning Brew',
    imageUrl:
      'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=1080&q=80',
    backdropGradient: ['#231914', '#130F0E', '#09090B'],
  },
  {
    id: 'gal-4',
    label: 'Coastal View',
    imageUrl:
      'https://images.unsplash.com/photo-1516483638261-f4dbaf036963?auto=format&fit=crop&w=1080&q=80',
    backdropGradient: ['#142029', '#0D1318', '#09090B'],
  },
  {
    id: 'gal-5',
    label: 'Build Session',
    imageUrl:
      'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1080&q=80',
    backdropGradient: ['#1A171C', '#100F13', '#09090B'],
  },
  {
    id: 'gal-6',
    label: 'Night Alley',
    imageUrl:
      'https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1080&q=80',
    backdropGradient: ['#191420', '#100E15', '#09090B'],
  },
];

export const VIDEO_LENS_SCENES: Record<'rear' | 'front', MockCaptureOption> = {
  rear: {
    id: 'vid-lens-rear',
    label: 'Rear 10s Reel',
    durationSec: 10,
    imageUrl:
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=1080&q=80',
    backdropGradient: ['#221417', '#130D0F', '#09090B'],
  },
  front: {
    id: 'vid-lens-front',
    label: 'Front 10s Reel',
    durationSec: 10,
    imageUrl:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1080&q=80',
    backdropGradient: ['#1A1624', '#0F0E15', '#09090B'],
  },
};

export const VIDEO_GALLERY_CLIPS: MockCaptureOption[] = [
  {
    id: 'clip-1',
    label: 'Street Fit · 0:08',
    durationSec: 8,
    aspectRatio: 9 / 16,
    imageUrl:
      'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=1080&q=80',
    backdropGradient: ['#241614', '#130E0E', '#09090B'],
  },
  {
    id: 'clip-2',
    label: 'Neon Rain · 0:06',
    durationSec: 6,
    aspectRatio: 9 / 16,
    imageUrl:
      'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=1080&q=80',
    backdropGradient: ['#24101B', '#120A10', '#09090B'],
  },
  {
    id: 'clip-3',
    label: 'Downtown · 0:10',
    durationSec: 10,
    aspectRatio: 9 / 16,
    imageUrl:
      'https://images.unsplash.com/photo-1480714378408-67cf0d13bc1b?auto=format&fit=crop&w=1080&q=80',
    backdropGradient: ['#111826', '#0B0E16', '#09090B'],
  },
  {
    id: 'clip-4',
    label: 'Golden Walk · 0:09',
    durationSec: 9,
    aspectRatio: 9 / 16,
    imageUrl:
      'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1080&q=80',
    backdropGradient: ['#231A10', '#120F0B', '#09090B'],
  },
];

export const LONG_VIDEO_GALLERY_OPTIONS: MockCaptureOption[] = [
  {
    id: 'vid-long-1',
    label: 'Evening Studio Walkthrough',
    durationSec: 48,
    aspectRatio: 16 / 9,
    imageUrl:
      'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1280&h=720&q=80',
    backdropGradient: ['#121826', '#0D1017', '#09090B'],
  },
  {
    id: 'vid-long-2',
    label: 'Monsoon Overpass · Wide Shot',
    durationSec: 84,
    aspectRatio: 16 / 9,
    imageUrl:
      'https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1280&h=720&q=80',
    backdropGradient: ['#1B1422', '#100E15', '#09090B'],
  },
  {
    id: 'vid-long-3',
    label: 'Manual Pour-Over Session',
    durationSec: 116,
    aspectRatio: 16 / 9,
    imageUrl:
      'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1280&h=720&q=80',
    backdropGradient: ['#211711', '#120E0B', '#09090B'],
  },
  {
    id: 'vid-long-4',
    label: 'Midnight Train Crossing',
    durationSec: 135,
    aspectRatio: 16 / 9,
    imageUrl:
      'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=1280&h=720&q=80',
    backdropGradient: ['#111924', '#0C1016', '#09090B'],
  },
  {
    id: 'vid-long-5',
    label: 'Dawn Rooftop Timelapse',
    durationSec: 185,
    aspectRatio: 16 / 9,
    imageUrl:
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1280&h=720&q=80',
    backdropGradient: ['#1E1915', '#11100E', '#09090B'],
  },
];

export const RECORDED_GALLERY_VIDEO_SAMPLE: MockCaptureOption = {
  id: 'vid-custom-rec',
  label: 'Camera Roll · Wide Clip',
  durationSec: 72,
  aspectRatio: 16 / 9,
  imageUrl:
    'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1280&h=720&q=80',
  backdropGradient: ['#161A24', '#0E1016', '#09090B'],
};
