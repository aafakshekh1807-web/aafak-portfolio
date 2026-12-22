import * as THREE from 'three';
import { createFile, CWH, FINISHES } from './file.ts';
import { loadFonts } from './paper.ts';
import { createSet } from './set.ts';

/** The homepage film: one file, driven by scroll from 0 to 1. */
const KEYS = ['x', 'y', 'rx', 'ry', 'rz', 's', 'explode', 'focus', 'write', 'pen', 'light', 'shade'] as const;
type Key = (typeof KEYS)[number];
export type Shot = Record<Key, number>;
//                    at     x     y     rx     ry     rz    s     expl focus write pen light shade
const WIDE: number[][] = [
  [0.0, /*hero*/ 2.0, -0.12, 0.05, -0.3, -0.03, 1.02, 0, 0, 5, 0, 0.95, 1],
  [0.03, 2.0, -0.12, 0.05, -0.3, -0.03, 1.02, 0, 0, 5, 0, 0.95, 1],
  [0.16, /*front*/ 0, -0.05, 0.04, -0.46, 0, 1.12, 0, 0, 5, 0, 0.95, 0],
  [0.31, /*apart*/ 0, -0.36, 0.3, -0.84, 0, 0.68, 1, 0, 5, 0, 1.15, 0],
  [0.45, 0, -0.36, 0.25, -0.7, 0, 0.7, 1, 0, 5, 0, 1.15, 0],
  [0.57, /*write*/ 1.5, -0.85, -0.82, 0, 0.26, 2.15, 1, 1, 6, 1, 1, 0],
  [0.8, 1.35, 0.95, -0.82, 0, 0.26, 2.15, 1, 1, 16.98, 1, 1, 0],
  [0.91, /*done*/ 0, -0.6, 0.05, 0.5, 0, 1.02, 0, 0, 16.98, 0, 1, 1],
  [1.0, 0, -0.6, 0.05, -0.4, 0, 1.02, 0, 0, 16.98, 0, 1, 1],
];
const TALL: number[][] = [
  [0.0, 0, -1.62, 0.05, -0.3, -0.03, 0.62, 0, 0, 5, 0, 0.95, 1],
  [0.03, 0, -1.62, 0.05, -0.3, -0.03, 0.62, 0, 0, 5, 0, 0.95, 1],
  [0.16, 0, -0.1, 0.04, -0.46, 0, 0.84, 0, 0, 5, 0, 0.95, 0],
  [0.31, 0, -0.5, 0.42, -0.8, 0, 0.47, 1, 0, 5, 0, 1.15, 0],
  [0.45, 0, -0.5, 0.36, -0.7, 0, 0.48, 1, 0, 5, 0, 1.15, 0],
  [0.57, 0.06, -1.15, -0.78, 0, 0.16, 1.08, 1, 1, 6, 1, 1, 0],
  [0.8, 0.06, -0.3, -0.78, 0, 0.16, 1.08, 1, 1, 16.98, 1, 1, 0],
  [0.91, 0, -0.7, 0.05, 0.5, 0, 0.8, 0, 0, 16.98, 0, 1, 1],
  [1.0, 0, -0.7, 0.05, -0.4, 0, 0.8, 0, 0, 16.98, 0, 1, 1],
];
/** The two files that stand behind the first one and step aside when the film starts: cover, x, y, z, turn, tilt. */
const FAN = [['homework', -1.02, 0.06, -0.75, 0.16, 0.15], ['project-file', 1.02, 0.02, -0.95, -0.5, -0.15]] as const;
const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
export function shotAt(p: number, tall: boolean): Shot {
  const rows = tall ? TALL : WIDE; let i = 0; while (i < rows.length - 2 && p > rows[i + 1]![0]!) i++;
  const a = rows[i]!, b = rows[i + 1]!, raw = Math.min(1, Math.max(0, (p - a[0]!) / (b[0]! - a[0]!))), t = smooth(raw);
  return Object.fromEntries(KEYS.map((k, n) => { const u = k === 'write' ? raw : t; return [k, a[n + 1]! + (b[n + 1]! - a[n + 1]!) * u]; })) as Shot;
}

export interface FilmOptions { progress: { current: number }; labels?: () => (HTMLElement | null)[]; still?: boolean; onReady?: () => void; onError?: () => void }
export async function mountFilm(host: HTMLElement, { progress, labels, still, onReady, onError }: FilmOptions) {
  await loadFonts();
  const set = createSet(host, { maxDpr: still ? 1 : 2, still: Boolean(still), onError }), file = createFile(FINISHES['practical-file']!, { full: true, res: innerWidth < 800 ? 768 : 1024 });
  const rig = new THREE.Group(); rig.add(file.root); set.scene.add(rig);
  const fan = FAN.map(([slug]) => { const f = createFile(FINISHES[slug]!, { res: 512 }); f.pose({ explode: 0, write: 0, focus: 0, pen: 0 }); set.scene.add(f.root); return f; });
  await set.gl.compileAsync(set.scene, set.camera).catch(() => {}); // so nothing hitches at the first scroll
  let began = 0, at = progress.current, px = 0, py = 0, tx = 0, ty = 0;
  const v = new THREE.Vector3(), move = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; set.wake(); };
  if (!still) addEventListener('pointermove', move, { passive: true });
  set.run((dt) => {
    // The film trails the scroll by a moment, which is what makes a coarse wheel or a flick look smooth.
    const k = still ? 1 : 1 - Math.exp(-dt * 9), kp = 1 - Math.exp(-dt * 5); at += (progress.current - at) * k; px += (tx - px) * kp; py += (ty - py) * kp;
    // Once, as the page opens, and by the clock so a slow device does not drag it out: the three files spread like a hand of cards and settle back onto the photo's framing.
    began ||= performance.now(); const age = (performance.now() - began) / 1000, fanned = !still && age < 2.8 && at < 0.02 ? Math.sin((Math.PI * age) / 2.8) ** 2 : 0;
    const s = shotAt(at, set.size.portrait), lean = 1 - s.focus * 0.7;
    rig.position.set(s.x, s.y + fanned * 0.07, 0); rig.scale.setScalar(s.s); rig.rotation.set(s.rx + py * 0.1 * lean, s.ry + px * 0.22 * lean + fanned * 0.3, s.rz);
    const first = shotAt(0, set.size.portrait), away = Math.max(0, (at - 0.015) / 0.1);
    fan.forEach((f, i) => {
      f.root.visible = away < 1; if (away >= 1) return;
      const [, x, y, z, ry, rz] = FAN[i]!, k = first.s, out = away * away * 7 * Math.sign(x);
      f.root.position.set(first.x + x * k * (1 + fanned * 0.16) + out, first.y + y * k - away * 0.6, z * k); f.root.scale.setScalar(k * 0.95); f.root.rotation.set(first.rx + py * 0.1, ry + px * 0.16 + fanned * 0.18, rz * (1 + fanned * 0.75) - out * 0.05);
    });
    file.pose({ explode: s.explode, focus: s.focus, write: s.write, pen: Math.max(0, (s.pen - 0.72) / 0.28) }); // the pen waits until the cover has moved away
    set.scene.environmentIntensity = s.light * 0.6; set.key.intensity = 1.7 * (0.55 + 0.45 * s.light); set.key.shadow.intensity = 1 - s.explode * (1 - s.focus) * 0.62; set.rim.intensity = 2.2 * (1 - s.shade);
    const flat = Math.min(1, Math.abs(s.rx) / 0.8); // lying down casts a wide shadow, standing up a thin one
    set.shade.visible = s.shade > 0.01; set.shade.material.opacity = s.shade * (0.75 - flat * 0.15);
    set.shade.position.set(s.x + 0.05, s.y - s.s * (1.6 - flat * 0.72), -0.9 - flat * 0.6); set.shade.scale.set(s.s * (3 + flat * 1.6 + Math.max(0, 1 - away) * 2.2), s.s * (0.34 + flat * 2.2), 1);
    const names = labels?.();
    if (names) {
      const show = Math.max(0, (s.explode - 0.82) / 0.18) * Math.max(0, 1 - s.focus * 8); rig.updateMatrixWorld();
      [file.front, ...file.sheets].forEach((part, i) => {
        const el = names[i]; if (!el) return;
        el.style.opacity = String(show); if (show <= 0) return;
        v.set(0.8, -CWH / 2, 0); part.localToWorld(v).project(set.camera);
        el.style.transform = `translate(${((v.x + 1) / 2) * set.size.w}px, ${((1 - v.y) / 2) * set.size.h}px)`;
      });
    }
    return fanned > 0 || Math.abs(progress.current - at) > 0.00005 || Math.abs(tx - px) + Math.abs(ty - py) > 0.001;
  });
  requestAnimationFrame(() => requestAnimationFrame(() => onReady?.()));
  return { wake: set.wake, destroy() { removeEventListener('pointermove', move); file.dispose(); fan.forEach((f) => f.dispose()); set.destroy(); } };
}
