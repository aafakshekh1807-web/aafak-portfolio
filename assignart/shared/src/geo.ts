export interface LatLng { lat: number; lng: number }

export function distanceKm(a: LatLng, b: LatLng): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export interface ServiceArea {
  label: string;
  center: LatLng;
  radiusKm: number;
  /** Used only when an address has no map pin. */
  pincodePrefixes: string[];
}

export type AreaCheck =
  | { status: 'inside' | 'outside'; distanceKm: number }
  /** Pincode looks right but there is no pin, so an admin has to confirm it. */
  | { status: 'unverified'; distanceKm: null }
  | { status: 'outside'; distanceKm: null };

export function checkServiceArea(area: ServiceArea, loc: { lat?: number | null; lng?: number | null; pincode: string }): AreaCheck {
  if (typeof loc.lat === 'number' && typeof loc.lng === 'number') {
    const d = Math.round(distanceKm(area.center, { lat: loc.lat, lng: loc.lng }) * 10) / 10;
    return { status: d <= area.radiusKm ? 'inside' : 'outside', distanceKm: d };
  }
  return { status: area.pincodePrefixes.some((p) => loc.pincode.startsWith(p)) ? 'unverified' : 'outside', distanceKm: null };
}
