import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createFile, FINISHES } from './file.ts';
import { loadFonts } from './paper.ts';
import { createSet } from './set.ts';

/** Four small moving models, one for each promise on the homepage: a bill, a lock, a map and a chat. One canvas draws all four over their cards. */
const clamp = (v: number) => Math.min(1, Math.max(0, v)), part = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const inOut = (t: number) => t * t * t * (t * (t * 6 - 15) + 10), land = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
const LOOP = [6.5, 6, 6, 6.5];

export interface PerksOptions { slots: () => (HTMLElement | null)[]; still?: number; only?: number; onReady?: () => void; onError?: () => void }
export async function mountPerks(host: HTMLElement, { slots, still, only, onReady, onError }: PerksOptions) {
  await loadFonts();
  const set = createSet(host, { maxDpr: still === undefined ? 1.75 : 1, still: still !== undefined, onError }), { scene, camera, key } = set, bin: { dispose(): void }[] = [], keep = <T extends { dispose(): void }>(x: T) => (bin.push(x), x);
  set.shade.visible = false; scene.environmentIntensity = 0.66; key.intensity = 1.9; key.shadow.mapSize.setScalar(1024); camera.fov = 12; camera.near = 5; camera.far = 90;
  const mat = (color: string, rest: THREE.MeshPhysicalMaterialParameters = {}) => keep(new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.35, ...rest }));
  const white = mat('#ffffff'), blue = mat('#1a4fe0', { roughness: 0.35 }), gold = mat('#ffb21a', { roughness: 0.32, metalness: 0.35 }), steel = mat('#dfe2e9', { metalness: 1, roughness: 0.18, clearcoat: 0 }), green = mat('#1c9c5a', { roughness: 0.35 }), ink = mat('#1d1d1f');
  const slab = (w: number, h: number, d: number, r = 0.06) => keep(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2.01, h / 2.01, d / 2.01)));
  const mesh = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  const models = [0, 1, 2, 3].map(() => { const g = new THREE.Group(); scene.add(g); return g; }) as [THREE.Group, THREE.Group, THREE.Group, THREE.Group];
  const disc = keep(new THREE.CylinderGeometry(1, 1, 1, 48)), ball = keep(new THREE.SphereGeometry(1, 32, 24));

  // 1. The bill: lines write themselves, then the coin lands on the total.
  const bill = new THREE.Group(); models[0].add(bill); mesh(bill, slab(1.7, 2.3, 0.1), white);
  mesh(bill, slab(0.36, 0.36, 0.06, 0.03), blue, -0.52, 0.78, 0.06);
  const pale = mat('#cfd6e6'), rows = [0.36, 0.08, -0.2].map((y, i) => [mesh(bill, slab(0.62 - i * 0.09, 0.1, 0.03, 0.015), pale, 0, y, 0.06), mesh(bill, slab(0.3, 0.1, 0.03, 0.015), pale, 0, y, 0.06)] as const);
  const total = mesh(bill, slab(1.34, 0.34, 0.06, 0.03), blue, 0, -0.72, 0.06), art = document.createElement('canvas'); art.width = art.height = 256;
  { const c = art.getContext('2d')!; c.strokeStyle = c.fillStyle = '#8a5200'; c.lineWidth = 9; c.beginPath(); c.arc(128, 128, 104, 0, 7); c.stroke(); c.font = '700 138px "Inter Variable", system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('₹', 128, 178); }
  const rupee = keep(new THREE.CanvasTexture(art)); rupee.colorSpace = THREE.SRGBColorSpace;
  const coin = new THREE.Group(), rim = mesh(coin, disc, gold); rim.scale.set(0.44, 0.11, 0.44); rim.rotation.x = Math.PI / 2; models[0].add(coin);
  for (const s of [1, -1]) { const f = mesh(coin, keep(new THREE.PlaneGeometry(0.82, 0.82)), keep(new THREE.MeshStandardMaterial({ map: rupee, transparent: true, roughness: 0.5 })), 0, 0, s * 0.057); f.castShadow = false; if (s < 0) f.rotation.y = Math.PI; }

  // 2. The lock closes over a file.
  const kept = createFile(FINISHES['practical-file']!, { res: 512 }); kept.pose({ explode: 0, write: 0, focus: 0, pen: 0 }); kept.root.scale.setScalar(0.7); models[1].add(kept.root);
  const lock = new THREE.Group(); models[1].add(lock); mesh(lock, slab(1.02, 0.84, 0.4, 0.13), gold); const hole = mesh(lock, disc, ink, 0, 0.06, 0.2); hole.scale.set(0.095, 0.03, 0.095); hole.rotation.x = Math.PI / 2; mesh(lock, slab(0.075, 0.24, 0.03, 0.012), ink, 0, -0.08, 0.2);
  const bow = new THREE.Group(); lock.add(bow);
  mesh(bow, keep(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.3, 0], [-0.3, 0.34], [-0.21, 0.56], [0, 0.65], [0.21, 0.56], [0.3, 0.34], [0.3, 0]].map(([x, y]) => new THREE.Vector3(x! + 0.3, y, 0))), 60, 0.075, 18)), steel); bow.position.x = -0.3;

  // 3. A pin that moves house.
  const map = new THREE.Group(); models[2].add(map); mesh(map, slab(2.7, 0.2, 2, 0.09), mat('#fffaf0')); const way = mat('#dfe3ec');
  for (const [x, z, w, d] of [[0, 0.12, 2.6, 0.2], [-0.45, 0, 0.18, 1.9], [0.72, 0, 0.14, 1.9]] as const) mesh(map, keep(new THREE.BoxGeometry(w, 0.012, d)), way, x, 0.106, z).castShadow = false;
  for (const [x, z, w, d, h, c] of [[-0.95, -0.45, 0.5, 0.5, 0.36, '#7ba6f6'], [-0.95, 0.6, 0.52, 0.4, 0.24, '#bcd3fb'], [0.14, -0.42, 0.6, 0.54, 0.5, '#5c8ff0'], [0.14, 0.6, 0.56, 0.4, 0.3, '#9dbff9'], [1.06, -0.45, 0.32, 0.5, 0.3, '#bcd3fb'], [1.06, 0.6, 0.34, 0.42, 0.42, '#ffcf70']] as const) mesh(map, slab(w, h, d, 0.04), mat(c), x, 0.1 + h / 2, z);
  const pin = new THREE.Group(); map.add(pin); mesh(pin, keep(new THREE.LatheGeometry([[0, 0], [0.05, 0.08], [0.17, 0.36], [0.36, 0.72], [0.42, 1.0], [0.36, 1.24], [0.2, 1.39], [0, 1.43]].map(([x, y]) => new THREE.Vector2(x, y)), 40)), blue).scale.setScalar(0.72); const eye = mesh(pin, disc, white, 0, 0.71, 0); eye.scale.set(0.135, 0.62, 0.135); eye.rotation.x = Math.PI / 2;
  const spots = [new THREE.Vector3(-0.95, 0.46, -0.42), new THREE.Vector3(1.06, 0.52, 0.6)] as const, trail = Array.from({ length: 9 }, (_, i) => { const o = mesh(map, ball, blue); o.scale.setScalar(0.035); const u = (i + 1) / 10; o.position.lerpVectors(spots[0], spots[1], u); o.position.y += Math.sin(u * Math.PI) * 1.05; o.castShadow = false; return o; });

  // 4. A question and its answer.
  const bubble = (w: number, h: number, m: THREE.Material, tail: number) => {
    const s = new THREE.Shape(), r = 0.27, x = w / 2, y = h / 2, t = tail; s.moveTo(-x + r, -y); if (t < 0) { s.lineTo(-x + 0.02, -y - 0.2); s.quadraticCurveTo(-x + 0.05, -y, -x, -y + r + 0.05); } else { s.lineTo(x - r, -y); s.lineTo(x - 0.02, -y - 0.2); s.quadraticCurveTo(x - 0.05, -y, x, -y + r + 0.05); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); }
    if (t < 0) { s.lineTo(-x, y - r); s.quadraticCurveTo(-x, y, -x + r, y); s.lineTo(x - r, y); s.quadraticCurveTo(x, y, x, y - r); s.lineTo(x, -y + r); s.quadraticCurveTo(x, -y, x - r, -y); s.lineTo(-x + r, -y); }
    const g = new THREE.Group(); models[3].add(g); mesh(g, keep(new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelSize: 0.045, bevelThickness: 0.045, bevelSegments: 5, curveSegments: 14 })), m, 0, 0, -0.06); return g;
  };
  const ask = bubble(1.75, 0.86, white, -1), reply = bubble(1.75, 0.86, green, 1), dots = [-0.38, 0, 0.38].map((x) => { const o = mesh(ask, ball, blue, x, 0, 0.13); o.scale.setScalar(0.115); return o; });
  const lines = [mesh(reply, slab(1.2, 0.12, 0.05, 0.02), white, 0, 0.14, 0.13), mesh(reply, slab(0.72, 0.12, 0.05, 0.02), white, -0.24, -0.14, 0.13)];

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 }, move = (e: PointerEvent) => { if (e.pointerType === 'mouse') { mouse.tx = e.clientX / innerWidth - 0.5; mouse.ty = e.clientY / innerHeight - 0.5; } };
  if (still === undefined) addEventListener('pointermove', move, { passive: true });
  let clock = still ?? 0;
  set.run((dt) => {
    if (still === undefined) clock += dt; const near = 1 - Math.exp(-dt * 5); mouse.x += (mouse.tx - mouse.x) * near; mouse.y += (mouse.ty - mouse.y) * near;
    // One unit of the scene is a fixed number of screen pixels, so each model can sit exactly on its card.
    const high = 14, unit = high / set.size.h, box = host.getBoundingClientRect(), dist = high / 2 / Math.tan(THREE.MathUtils.degToRad(6)); camera.position.set(0, 0, dist); camera.lookAt(0, 0, 0); camera.near = dist - 12; camera.far = dist + 12; camera.updateProjectionMatrix();
    key.position.set(-5, 9, 12); const s = key.shadow.camera, half = (set.size.w * unit) / 2; Object.assign(s, { left: -half, right: half, top: high / 2, bottom: -high / 2, near: 1, far: 40 }); s.updateProjectionMatrix();
    const at = (i: number) => (clock % LOOP[i]!) / LOOP[i]!, els = slots();
    models.forEach((m, i) => {
      const el = els[i]; m.visible = Boolean(el) && (only === undefined || only === i); if (!el) return; const r = el.getBoundingClientRect();
      m.position.set((r.left + r.width / 2 - box.left - box.width / 2) * unit, -(r.top + r.height / 2 - box.top - box.height / 2) * unit + Math.sin(clock * 1.3 + i) * 0.03, 0); m.scale.setScalar(Math.min(r.height, r.width * 0.95) * unit / 2.9);
      m.rotation.set(mouse.y * 0.18, mouse.x * 0.35, 0);
    });
    { const p = at(0), end = 1 - inOut(part(p, 0.93, 1)); bill.rotation.set(-0.08, -0.42 + Math.sin(clock * 0.7) * 0.07, 0.03); bill.position.x = -0.25;
      rows.forEach(([a, b], i) => { const u = Math.max(0.001, inOut(part(p, 0.06 + i * 0.1, 0.2 + i * 0.1)) * end), wa = 0.62 - i * 0.09; a.scale.x = b.scale.x = u; a.position.x = -0.68 + (wa * u) / 2; b.position.x = 0.68 - 0.15 * u; });
      const k = Math.max(0.001, land(part(p, 0.4, 0.5)) * end); total.scale.set(k, k, 1);
      const f = part(p, 0.44, 0.68); coin.position.set(0.8, -0.55 + (1 - inOut(f)) * 1.1 + Math.sin(f * Math.PI) * 0.75, 0.55); coin.scale.setScalar(Math.max(0.001, clamp(f * 7) * end)); coin.rotation.set(0.05, -0.3 + (1 - (1 - (1 - f) ** 3)) * Math.PI * 4, 0); }
    { const p = at(1), open = inOut(part(p, 0.05, 0.22)) - (p > 0.62 ? land(part(p, 0.62, 0.74)) : 0), snap = Math.sin(part(p, 0.72, 0.84) * Math.PI) * 0.06, slide = inOut(part(p, 0.12, 0.3)) - inOut(part(p, 0.34, 0.56));
      kept.root.position.set(-0.28 - slide * 0.12, 0.12 + slide * 0.42, -0.25); kept.root.rotation.set(0.04, 0.42 + slide * 0.12, 0.05); lock.position.set(0.52, -0.62, 0.62); lock.rotation.set(0.02, -0.36 + Math.sin(clock * 0.8) * 0.06, 0); lock.scale.set(1 + snap * 0.6, 1 - snap, 1 + snap * 0.6); bow.position.y = 0.4 + open * 0.24; bow.rotation.y = -open * 0.95; }
    { const p = at(2), go = inOut(part(p, 0.12, 0.42)) - inOut(part(p, 0.62, 0.92)), hop = Math.sin(clamp(go) * Math.PI); map.rotation.set(0.62, -0.5 + Math.sin(clock * 0.5) * 0.06, 0, 'XYZ'); map.position.y = -0.5; map.scale.setScalar(0.92); pin.rotation.y = 0.5; pin.position.lerpVectors(spots[0], spots[1], go); pin.position.y += hop * 1.05; pin.rotation.z = -hop * 0.28 * (p < 0.5 ? 1 : -1);
      const thud = Math.sin(part(p, 0.4, 0.5) * Math.PI) + Math.sin(part(p, 0.9, 1) * Math.PI); pin.scale.set(1 + thud * 0.1, 1 - thud * 0.13, 1 + thud * 0.1); trail.forEach((o, i) => { const u = (i + 1) / 10; o.scale.setScalar(Math.max(0.0001, 0.04 * clamp(p < 0.5 ? (go - u) * 14 : (u - 0) * 14 * (go > u ? 1 : 0)))); }); }
    { const p = at(3), end = 1 - inOut(part(p, 0.94, 1)), a = Math.max(0.001, land(part(p, 0.02, 0.12)) * end), b = Math.max(0.001, land(part(p, 0.4, 0.5)) * end); ask.scale.setScalar(a); reply.scale.setScalar(b); ask.position.set(-0.34, 0.6, 0); reply.position.set(0.34, -0.58, 0.3); ask.rotation.set(-0.05, 0.42 + Math.sin(clock * 0.9) * 0.06, 0.03); reply.rotation.set(-0.05, -0.38 + Math.sin(clock * 0.9 + 1) * 0.06, -0.03);
      dots.forEach((o, i) => { o.position.y = Math.max(0, Math.sin(clock * 5.5 - i * 0.75)) * 0.13 * (1 - part(p, 0.38, 0.42)); }); lines.forEach((o, i) => { const u = Math.max(0.001, inOut(part(p, 0.48 + i * 0.07, 0.62 + i * 0.07))), w = i ? 0.72 : 1.2; o.scale.x = u; o.position.x = -0.6 + (w * u) / 2; }); }
    return still === undefined;
  });
  requestAnimationFrame(() => requestAnimationFrame(() => onReady?.()));
  return { destroy() { removeEventListener('pointermove', move); kept.dispose(); bin.forEach((x) => x.dispose()); set.destroy(); } };
}
