import { config, integrations } from '../config.ts';
import { AppError } from '../lib/errors.ts';

/** Server-side Google Maps calls. The key used here is never sent to a browser. */
async function call(url: string, init?: RequestInit) {
  if (!integrations.mapsServer()) throw new AppError(503, 'MAPS_NOT_CONFIGURED', 'Address lookup is not switched on yet. Please type the address.');
  let res: Response;
  try { res = await fetch(url, { ...init, signal: AbortSignal.timeout(6000) }); }
  catch { throw new AppError(502, 'MAPS_FAILED', 'Address lookup did not respond. Please type the address.'); }
  if (!res.ok) {
    console.error('[maps] HTTP', res.status, (await res.text()).slice(0, 300));
    throw new AppError(502, 'MAPS_FAILED', 'Address lookup did not work. Please type the address.');
  }
  return res.json() as Promise<any>;
}

export interface GeocodedAddress { address: string; pincode: string; lat: number; lng: number }

const fromGeocode = (r: any): GeocodedAddress => ({
  address: r.formatted_address ?? '',
  pincode: r.address_components?.find((c: any) => c.types.includes('postal_code'))?.long_name ?? '',
  lat: r.geometry.location.lat, lng: r.geometry.location.lng,
});

export async function geocode(query: { address: string } | { lat: number; lng: number }): Promise<GeocodedAddress | null> {
  const q = new URLSearchParams({ key: config.google.mapsServerKey, region: 'in', language: 'en' });
  if ('address' in query) q.set('address', query.address); else q.set('latlng', `${query.lat},${query.lng}`);
  const data = await call(`https://maps.googleapis.com/maps/api/geocode/json?${q}`);
  if (data.status === 'ZERO_RESULTS') return null;
  if (data.status !== 'OK') {
    console.error('[maps] geocode', data.status, data.error_message);
    throw new AppError(502, 'MAPS_FAILED', 'Address lookup did not work. Please type the address.');
  }
  return fromGeocode(data.results[0]);
}

export async function autocomplete(input: string, near: { lat: number; lng: number }, sessionToken: string) {
  const data = await call('https://places.googleapis.com/v1/places:autocomplete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': config.google.mapsServerKey },
    body: JSON.stringify({ input, sessionToken, includedRegionCodes: ['in'], locationBias: { circle: { center: { latitude: near.lat, longitude: near.lng }, radius: 40_000 } } }),
  });
  return ((data.suggestions ?? []) as any[]).filter((s) => s.placePrediction).slice(0, 5)
    .map((s) => ({ placeId: s.placePrediction.placeId as string, text: s.placePrediction.text.text as string }));
}

export async function placeDetails(placeId: string, sessionToken: string): Promise<GeocodedAddress> {
  const data = await call(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?sessionToken=${encodeURIComponent(sessionToken)}`, {
    headers: { 'X-Goog-Api-Key': config.google.mapsServerKey, 'X-Goog-FieldMask': 'formattedAddress,location,addressComponents' },
  });
  return {
    address: data.formattedAddress ?? '', lat: data.location.latitude, lng: data.location.longitude,
    pincode: data.addressComponents?.find((c: any) => c.types.includes('postal_code'))?.longText ?? '',
  };
}
