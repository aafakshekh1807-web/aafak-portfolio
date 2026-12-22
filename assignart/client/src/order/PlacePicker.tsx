import { Crosshair, MapPin, MapTrifold } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { Button, Field, Notice } from '../components/ui.tsx';
import { api } from '../lib/api.ts';
import { useSite } from '../lib/site.ts';
import type { PlaceDraft } from './draft.ts';

interface Found { address: string; pincode: string; lat: number; lng: number }
let mapsLoading: Promise<any> | null = null;
/** Loads Google Maps only when someone opens the map. The browser key must be restricted by referrer. */
function loadMaps(key: string): Promise<any> {
  const g = (window as any).google;
  if (g?.maps?.importLibrary) return g.maps.importLibrary('maps');
  mapsLoading ??= new Promise((resolve, reject) => {
    (window as any).__assignartMaps = () => (window as any).google.maps.importLibrary('maps').then(resolve, reject);
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&loading=async&callback=__assignartMaps&region=IN`;
    s.async = true; s.onerror = () => { mapsLoading = null; reject(new Error('blocked')); };
    document.head.append(s);
  });
  return mapsLoading;
}

/** The pin stays in the middle and the map moves under it, which is easier on a phone than dragging a marker. */
function MapBox({ apiKey, center, radiusKm, value, onPick }: { apiKey: string; center: { lat: number; lng: number }; radiusKm: number; value: { lat: number; lng: number } | null; onPick: (p: { lat: number; lng: number }) => void }) {
  const box = useRef<HTMLDivElement>(null), map = useRef<any>(null), [failed, setFailed] = useState(false);
  useEffect(() => {
    let gone = false;
    loadMaps(apiKey).then(({ Map, Circle }) => {
      if (gone || !box.current) return;
      map.current = new Map(box.current, { center: value ?? center, zoom: value ? 17 : 12, disableDefaultUI: true, zoomControl: true, gestureHandling: 'greedy', clickableIcons: false });
      new Circle({ map: map.current, center, radius: radiusKm * 1000, strokeColor: '#1a4fe0', strokeWeight: 2, fillOpacity: 0.04, fillColor: '#1a4fe0', clickable: false });
    }, () => setFailed(true));
    return () => { gone = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (value && map.current) { map.current.setCenter(value); map.current.setZoom(17); } }, [value?.lat, value?.lng]);
  if (failed) return <Notice tone="warn">The map could not load. You can still type your address below.</Notice>;
  return <div className="overflow-hidden rounded-2xl border-2 border-line"><div className="relative h-72" data-lenis-prevent><div ref={box} className="absolute inset-0 bg-wash" /><MapPin aria-hidden size={44} weight="fill" className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full text-pink-dark" /></div>
    <div className="flex flex-wrap items-center justify-between gap-3 p-3"><p className="text-[0.95rem] text-soft">Move the map until the pin is on your door.</p><Button small onClick={() => { const c = map.current?.getCenter(); if (c) onPick({ lat: c.lat(), lng: c.lng() }); }}>Use this spot</Button></div></div>;
}

export default function PlacePicker({ value, onChange, errors, idPrefix = 'location.' }: { value: PlaceDraft; onChange: (p: PlaceDraft) => void; errors: Record<string, string>; idPrefix?: string }) {
  const { data: site } = useSite();
  const [gps, setGps] = useState<'idle' | 'busy'>('idle'), [note, setNote] = useState<{ tone: 'good' | 'warn'; text: string } | null>(null), [showMap, setShowMap] = useState(false);
  const [hits, setHits] = useState<{ placeId: string; text: string }[]>([]), session = useRef(crypto.randomUUID()), typed = useRef(false), latest = useRef(value);
  latest.current = value;
  const lookup = Boolean(site?.maps.lookup), key = site?.maps.browserKey;
  const set = (p: Partial<PlaceDraft>) => onChange({ ...latest.current, ...p });

  const pin = async (p: { lat: number; lng: number }, source: 'gps' | 'map') => {
    set({ ...p, source });
    if (!lookup) { setNote({ tone: 'good', text: 'Location pinned. Now type your address so we can find the door.' }); return; }
    try {
      const { result } = await api<{ result: Found | null }>(`/location/reverse?lat=${p.lat}&lng=${p.lng}`);
      if (result) set({ ...p, source, address: result.address, pincode: result.pincode || latest.current.pincode });
      setNote({ tone: 'good', text: 'Location pinned. Check the address below and add your house number.' });
    } catch (e) { setNote({ tone: 'warn', text: `Location pinned, but ${(e as Error).message.charAt(0).toLowerCase()}${(e as Error).message.slice(1)}` }); }
  };
  const locate = () => {
    if (!navigator.geolocation) { setNote({ tone: 'warn', text: 'This browser cannot share a location. Please type your address.' }); return; }
    setGps('busy'); setNote(null);
    navigator.geolocation.getCurrentPosition(
      (p) => { setGps('idle'); void pin({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }, 'gps'); },
      (e) => { setGps('idle'); setNote({ tone: 'warn', text: e.code === e.PERMISSION_DENIED ? `Location access is off. ${key ? 'Pick the spot on the map or type' : 'Please type'} your address instead.` : 'We could not get your location. Please type your address instead.' }); },
      { enableHighAccuracy: true, timeout: 12_000, maximumAge: 60_000 });
  };
  useEffect(() => {
    if (!lookup || !typed.current || value.address.trim().length < 4) { setHits([]); return; }
    const c = new AbortController();
    const t = setTimeout(() => { api<{ suggestions: typeof hits }>(`/location/autocomplete?q=${encodeURIComponent(value.address.slice(0, 200))}&session=${session.current}`, { signal: c.signal }).then((r) => setHits(r.suggestions), () => setHits([])); }, 350);
    return () => { clearTimeout(t); c.abort(); };
  }, [value.address, lookup]);
  const choose = async (h: { placeId: string; text: string }) => {
    typed.current = false; setHits([]);
    try { const { result } = await api<{ result: Found }>(`/location/place/${encodeURIComponent(h.placeId)}?session=${session.current}`); set({ ...result, source: 'autocomplete' }); setNote({ tone: 'good', text: 'Address found. Add your house number if it is missing.' }); }
    catch { set({ address: h.text }); }
    session.current = crypto.randomUUID();
  };
  const pinned = value.lat !== null && value.lng !== null;
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap gap-3">
        <Button tone="white" small busy={gps === 'busy'} onClick={locate}>{gps === 'idle' && <Crosshair size={20} weight="bold" />}Use my location</Button>
        {key && <Button tone="white" small onClick={() => setShowMap(!showMap)} aria-expanded={showMap}><MapTrifold size={20} weight="bold" />{showMap ? 'Hide map' : 'Pick on map'}</Button>}
      </div>
      {note && <Notice tone={note.tone}>{note.text}</Notice>}
      {key && showMap && site && <MapBox apiKey={key} center={site.serviceArea.center} radiusKm={site.serviceArea.radiusKm} value={pinned ? { lat: value.lat!, lng: value.lng! } : null} onPick={(p) => void pin(p, 'map')} />}
      <div className="relative">
        <Field label="Full address" hint="House number, street and area" error={errors[`${idPrefix}address`]}><textarea className="field min-h-24" autoComplete="street-address" value={value.address} onChange={(e) => { typed.current = true; set({ address: e.target.value }); }} /></Field>
        {hits.length > 0 && <ul aria-label="Address suggestions" className="tile absolute inset-x-0 top-full z-20 mt-1 overflow-hidden shadow-xl">{hits.map((h) => <li key={h.placeId}><button type="button" onClick={() => void choose(h)} className="flex w-full gap-2 px-4 py-3 text-left hover:bg-wash"><MapPin size={20} weight="fill" className="mt-0.5 shrink-0 text-blue" />{h.text}</button></li>)}<li className="px-4 py-1.5 text-right text-xs text-soft">Powered by Google</li></ul>}
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Pincode" error={errors[`${idPrefix}pincode`]}><input className="field num" inputMode="numeric" autoComplete="postal-code" maxLength={6} value={value.pincode} onChange={(e) => set({ pincode: e.target.value.replace(/\D/g, '') })} /></Field>
        <Field label="Landmark" optional error={errors[`${idPrefix}landmark`]}><input className="field" value={value.landmark} onChange={(e) => set({ landmark: e.target.value })} /></Field>
      </div>
      {pinned && <p className="flex flex-wrap items-center gap-x-3 text-[0.95rem] text-soft"><span className="num">Map pin: {value.lat!.toFixed(5)}, {value.lng!.toFixed(5)}</span><button type="button" className="link" onClick={() => { set({ lat: null, lng: null, source: 'manual' }); setNote(null); }}>Remove pin</button></p>}
      <Field label="Delivery instructions" optional error={errors[`${idPrefix}instructions`]}><input className="field" placeholder="For example, call before coming" value={value.instructions} onChange={(e) => set({ instructions: e.target.value })} /></Field>
    </div>
  );
}
