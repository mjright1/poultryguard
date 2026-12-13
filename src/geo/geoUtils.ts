import type { DiseaseSurveillanceZone, FarmLocation, GeoCoordinate } from '../api/types';

export type BasemapMode = 'satellite' | 'osm' | 'offline_vector';

export interface NearbyGeoService {
  id: string;
  name: string;
  category: 'Veterinary' | 'Hatchery' | 'Feed Supplier' | 'Laboratory';
  district: string;
  latitude: number;
  longitude: number;
  phone: string;
  verifiedPartner: boolean;
}

export const OFFLINE_GEO_CACHE_KEY = 'flockora-offline-geo-cache-v1';

export const SEED_SURVEILLANCE_ZONES: DiseaseSurveillanceZone[] = [
  {
    id: 'zone-wakiso-resp',
    title: 'Wakiso Coastal Respiratory Watch Zone',
    district: 'Wakiso North',
    centerLat: 0.3915,
    centerLng: 32.5485,
    radiusKm: 3.2,
    severity: 'Watch',
    signalSource: 'Community Early Warning',
    reportedAt: '2026-12-12',
    advisory: 'Tighten footbath disinfection and avoid mixing visiting live-bird transport crates.',
  },
  {
    id: 'zone-kampala-bio',
    title: 'Nansana–Kawempe Peri-Urban Biosecurity Buffer',
    district: 'Kampala / Kawempe',
    centerLat: 0.3545,
    centerLng: 32.5435,
    radiusKm: 2.1,
    severity: 'Elevated',
    signalSource: 'Veterinary Registry',
    reportedAt: '2026-12-11',
    advisory: 'Verify Newcastle vaccination cold-chain records and isolate any new arrivals for 14 days.',
  },
];

export const SEED_NEARBY_SERVICES: NearbyGeoService[] = [
  {
    id: 'svc-vet-kampala',
    name: 'Kampala Vet Services (Dr. Sarah Kigozi)',
    category: 'Veterinary',
    district: 'Kawempe / Kampala',
    latitude: 0.3578,
    longitude: 32.5625,
    phone: '+256-700-220300',
    verifiedPartner: true,
  },
  {
    id: 'svc-feed-agrifeed',
    name: 'AgriFeed Uganda Supply Hub',
    category: 'Feed Supplier',
    district: 'Kampala Industrial Area',
    latitude: 0.3264,
    longitude: 32.5962,
    phone: '+256-700-660700',
    verifiedPartner: true,
  },
  {
    id: 'svc-lab-unbs',
    name: 'Central Diagnostic & Feed Standards Lab',
    category: 'Laboratory',
    district: 'Kampala Central',
    latitude: 0.3412,
    longitude: 32.5744,
    phone: '+256-414-000300',
    verifiedPartner: true,
  },
  {
    id: 'svc-hatch-entebbe',
    name: 'Victoria Hatcheries Dispatch Depot',
    category: 'Hatchery',
    district: 'Wakiso / Entebbe Rd',
    latitude: 0.3095,
    longitude: 32.5515,
    phone: '+256-700-770800',
    verifiedPartner: true,
  },
];

export const DEFAULT_KAWEMPE_BOUNDARY: GeoCoordinate[] = [
  { lat: 0.3712, lng: 32.5646 },
  { lat: 0.3714, lng: 32.5692 },
  { lat: 0.3672, lng: 32.5695 },
  { lat: 0.3670, lng: 32.5648 },
];

export const DISTRICT_DISTRIBUTION_SEED = [
  { label: 'Kampala', value: 42 },
  { label: 'Wakiso', value: 68 },
  { label: 'Mukono', value: 39 },
  { label: 'Luweero', value: 27 },
  { label: 'Masaka', value: 31 },
];

/** Haversine distance in kilometers between two WGS84 points. */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

/** Compass bearing (N, NE, E, etc.) from point A to point B. */
export function compassBearing(lat1: number, lng1: number, lat2: number, lng2: number): string {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const dLng = toRad(lng2 - lng1);
  const y = Math.sin(dLng) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLng);
  const deg = (toDeg(Math.atan2(y, x)) + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(deg / 45) % 8] ?? 'N';
}

export interface OfflineGeoSnapshot {
  savedAt: string;
  locations: FarmLocation[];
  zones: DiseaseSurveillanceZone[];
  services: NearbyGeoService[];
}

export function saveOfflineGeoSnapshot(snapshot: OfflineGeoSnapshot): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(OFFLINE_GEO_CACHE_KEY, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

export function loadOfflineGeoSnapshot(): OfflineGeoSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(OFFLINE_GEO_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as OfflineGeoSnapshot;
  } catch {
    return null;
  }
}
