import { Photo } from '@/types';
import shootBrutalismus2026 from '@/constants/data/photos-shoot-20261114.json';
import shootSuzySheer2026 from '@/constants/data/photos-shoot-20261122.json';
import shootPatch2026 from '@/constants/data/photos-shoot-20261108.json';
import shootRosaceaBoy2026 from '@/constants/data/photos-shoot-20261123.json';
import shootOsamason2026 from '@/constants/data/photos-shoot-20261101.json';
import shootBassvictim2026 from '@/constants/data/photos-shoot-20261022.json';
import shootNation2026 from '@/constants/data/photos-shoot-20261106.json';
import shootNov2026 from '@/constants/data/photos-shoot-20261105.json';
import shootLateSept2026 from '@/constants/data/photos-shoot-20260930.json';
import shootFeb2026 from '@/constants/data/photos-shoot-20260228.json';
import shootSept2026 from '@/constants/data/photos-shoot-20260903.json';
import shootJune2026 from '@/constants/data/photos-shoot-20260612.json';
import shootAug2026 from '@/constants/data/photos-shoot-20260822.json';
import shootJuly2026 from '@/constants/data/photos-shoot-20260724.json';

/**
 * Photo portfolio data for Imanol Villagomez
 * Images are located in /public/images/
 *
 * To mark a photo as an "Edit" (separate from artist work), add: isEdit: true
 * Photos without isEdit will be organized by their client/artist name
 */

/** Tour labels for the Photos page tour filter (aligned with shoot / archive). */
const PHOTO_TOUR = {
  NETTSPEND: 'NETTSPEND - EARLYLIFE CRISIS USA TOUR',
  SAINT: '1300SAINT - THE SAVIOR TOUR',
  PUMA: 'PUMA BLUE - CROAK DREAM TOUR',
  HOLLIS: '2HOLLIS - THE STAR TOUR',
  FROST: 'FROST CHILDREN - SISTER TOUR',
  OSAMASON: 'OSAMASON - PYSKOTIC US TOUR',
  YUNG: 'YUNG LEAN - FOREVER YUNG TOUR',
} as const;

/** The Hellp is not on the main tour list; keeps a distinct filter bucket. */
const PHOTO_TOUR_HELLP = 'THE HELLP - US TOUR';

function tourForSept2026Shoot(_client: string | undefined): string {
  return 'YE LIVE IN CHICAGO';
}

function tourForAug2026Shoot(client: string | undefined): string {
  switch (client) {
    case 'ROMMULAS':
      return 'ROMMULAS - RHEA SILVIA TOUR';
    case 'DGNR8':
      return 'DGNR8 - US TOUR';
    default:
      return 'ROMMULAS - RHEA SILVIA TOUR';
  }
}

function tourForJuly2026Shoot(_client: string | undefined): string {
  return 'NINE VICIOUS - EMOTIONS TOUR';
}

function tourForJune2026Shoot(client: string | undefined): string {
  switch (client) {
    case 'Sofaygo':
      return 'SOFAYGO - OCTANE TOUR';
    case 'SahBabii':
      return 'SAHBABII - OCTANE TOUR';
    case 'Don Toliver':
      return 'DON TOLIVER - OCTANE TOUR';
    default:
      return 'OCTANE TOUR';
  }
}

function tourForFeb2026Shoot(client: string | undefined): string {
  switch (client) {
    case 'Puma Blue':
      return PHOTO_TOUR.PUMA;
    case '1300saint':
      return PHOTO_TOUR.SAINT;
    case 'NETTSPEND':
    case 'Kels':
      return PHOTO_TOUR.NETTSPEND;
    case 'Salami':
      return 'SALAMI - CROAK DREAM TOUR';
    default:
      return PHOTO_TOUR.NETTSPEND;
  }
}

function tourForArchiveClient(client: string | undefined): string {
  switch (client) {
    case 'Frost Children':
      return PHOTO_TOUR.FROST;
    case '2hollis':
      return PHOTO_TOUR.HOLLIS;
    case 'Yung Lean':
      return PHOTO_TOUR.YUNG;
    case 'Osamason':
      return PHOTO_TOUR.OSAMASON;
    case 'The Hellp':
      return PHOTO_TOUR_HELLP;
    default:
      return PHOTO_TOUR.NETTSPEND;
  }
}

const photosArchive: Photo[] = [
  {
    id: 'photo-2',
    imageUrl: '/images/frostchildren-7.jpeg',
    year: 2025,
    client: 'Frost Children',
  },
  {
    id: 'photo-3',
    imageUrl: '/images/thehellp-3.jpeg',
    year: 2025,
    client: 'The Hellp',
  },
  {
    id: 'photo-4',
    imageUrl: '/images/2hollis-1.jpeg',
    year: 2025,
    client: '2hollis',
  },
  {
    id: 'photo-5',
    imageUrl: '/images/frostchildren-6.jpeg',
    year: 2025,
    client: 'Frost Children',
  },
  {
    id: 'photo-7',
    imageUrl: '/images/yunglean-4.jpeg',
    year: 2025,
    client: 'Yung Lean',
  },
  {
    id: 'photo-8',
    imageUrl: '/images/thehellp-4.jpeg',
    year: 2025,
    client: 'The Hellp',
  },
  {
    id: 'photo-9',
    imageUrl: '/images/2hollis-2.jpeg',
    year: 2025,
    client: '2hollis',
  },
  {
    id: 'photo-10',
    imageUrl: '/images/frostchildren-5.jpeg',
    year: 2025,
    client: 'Frost Children',
  },
  {
    id: 'photo-11',
    imageUrl: '/images/yunglean-3.jpeg',
    year: 2025,
    client: 'Yung Lean',
  },
  {
    id: 'photo-12',
    imageUrl: '/images/frostchildren-4.jpeg',
    year: 2025,
    client: '2hollis',
  },
  {
    id: 'photo-13',
    imageUrl: '/images/frostchildren-3.jpeg',
    year: 2025,
    client: 'Frost Children',
  },
  {
    id: 'photo-14',
    imageUrl: '/images/yunglean-2.jpeg',
    year: 2025,
    client: 'Yung Lean',
  },
  {
    id: 'photo-15',
    imageUrl: '/images/frostchildren-2.jpeg',
    year: 2025,
    client: 'Frost Children',
  },
  {
    id: 'photo-16',
    imageUrl: '/images/thehellp-2.jpeg',
    year: 2025,
    client: 'The Hellp',
  },
  {
    id: 'photo-17',
    imageUrl: '/images/osamason-3.jpeg',
    year: 2025,
    client: 'Osamason',
  },
  {
    id: 'photo-18',
    imageUrl: '/images/osamason-2.jpeg',
    year: 2025,
    client: 'Osamason',
  },
  {
    id: 'photo-19',
    imageUrl: '/images/osamason-1.jpeg',
    year: 2025,
    client: 'Osamason',
  },
  {
    id: 'photo-20',
    imageUrl: '/images/frostchildren-1.jpeg',
    year: 2025,
    client: 'Frost Children',
  },
  {
    id: 'photo-21',
    imageUrl: '/images/thehellp-1.jpeg',
    year: 2025,
    client: 'The Hellp',
  },
  {
    id: 'photo-22',
    imageUrl: '/images/yunglean-1.jpeg',
    year: 2025,
    client: 'Yung Lean',
  },
];

/**
 * Newest shoot first. The export below sorts by year only, and that sort is
 * stable, so within a year this array order is what the site shows — keep
 * shoots listed most-recent-first.
 */
const photosChronological: Photo[] = [
  // BRUTALISMUS 3000 (shot Nov 14) — array order is 1st through 10th as requested.
  // No tour given, so untagged.
  ...(shootBrutalismus2026 as Photo[]),
  // SUZY SHEER (shot Nov 8) — array order is 1st through 6th as requested.
  // Data file uses 20261122 because photos-shoot-20261123.json is ROSACEA BOY and photos-shoot-20261108.json is PATCH+.
  // No tour given, so untagged.
  ...(shootSuzySheer2026 as Photo[]),
  // PATCH+ (shot Nov 8) — array order is 1st through 5th as requested.
  // No tour given, so untagged.
  ...(shootPatch2026 as Photo[]),
  // ROSACEA BOY (shot Nov 8) — array order is 1st through 7th as requested.
  // No tour given, so untagged.
  ...(shootRosaceaBoy2026 as Photo[]),
  // OSAMASON (shot Nov 1) — array order is 1st through 12th as requested.
  // Data file uses the shoot date because photos-shoot-20261106.json is already the NATION drop.
  // No tour given, so untagged.
  ...(shootOsamason2026 as Photo[]),
  // BASSVICTIM (shot Oct 22, delivered Nov 6) — array order is 1st through 6th as requested.
  // Data file uses the shoot date because photos-shoot-20261106.json is already the NATION drop.
  // No tour given, so untagged.
  ...(shootBassvictim2026 as Photo[]),
  // NATION (shot Oct 23) — array order is the client's requested sequence; no tour given, so untagged
  ...(shootNation2026 as Photo[]),
  // LIGHT REMOVAL (shot Oct 22) — on top of ESDEEKID; frame order, repeat frames removed; no tour given, so untagged
  ...(shootNov2026 as Photo[]),
  // ESDEEKID (shot Sep 26) — array order is the client's requested sequence; no tour given, so untagged
  ...(shootLateSept2026 as Photo[]),
  // YE (shot Sep 3) — array order leads with the B&W masked portrait, not frame number
  ...(shootSept2026 as Photo[]).map((p) => ({
    ...p,
    tour: p.tour ?? tourForSept2026Shoot(p.client),
  })),
  // Aug 2026 delivery: ROMMULAS (shot Aug 20) then DGNR8 (Aug 14)
  ...(shootAug2026 as Photo[]).map((p) => ({
    ...p,
    tour: p.tour ?? tourForAug2026Shoot(p.client),
  })),
  // NINE VICIOUS (shot Jul 24)
  ...(shootJuly2026 as Photo[]).map((p) => ({
    ...p,
    tour: p.tour ?? tourForJuly2026Shoot(p.client),
  })),
  ...(shootJune2026 as Photo[]).map((p) => ({
    ...p,
    tour: p.tour ?? tourForJune2026Shoot(p.client),
  })),
  ...(shootFeb2026 as Photo[]).map((p) => ({
    ...p,
    tour: p.tour ?? tourForFeb2026Shoot(p.client),
  })),
  ...photosArchive.map((p) => ({
    ...p,
    tour: p.tour ?? tourForArchiveClient(p.client),
  })),
];

/**
 * Newest first, no pinning — order comes purely from recency. The sort is stable,
 * so shoots within the same year keep the order they have in photosChronological.
 */
export const photos: Photo[] = [...photosChronological].sort(
  (a, b) => (b.year ?? 0) - (a.year ?? 0)
);
