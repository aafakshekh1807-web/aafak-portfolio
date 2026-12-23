import * as THREE from 'three';
import { createFile, FINISHES, type Finish } from './file.ts';
import { loadFonts } from './paper.ts';
import { createSet } from './set.ts';

/** One file on a stand. It turns once while the cover changes, and the visitor can drag it round. */
export async function mountViewer(host: HTMLElement, { slug, still, shift = 0, pages, onReady, onError }: { slug: string; still?: { rx: number; ry: number; rz?: number; s?: number; y?: number }; shift?: number; pages?: number; onReady?: () => void; onError?: () => void }) {
  await loadFonts();
  const of = (s: string): Finish => FINISHES[s] ?? FINISHES.other!;
  const set = createSet(host, { maxDpr: still ? 1 : 2, still: Boolean(still), onError }), file = createFile(of(slug), { res: 1024 });
  const rig = new THREE.Group(); rig.add(file.root); set.scene.add(rig);
  file.pose({ explode: 0, write: 0, focus: 0, pen: 0 });
  const rest = still ? still.ry : -0.36, tilt = still ? still.rx : 0.08;
  let spin = 1, next: Finish | null = null, yaw = 0, vel = 0, down: number | null = null, lastX = 0, squash = 1, thick = of(slug).thick, want = thick;
  const el = set.gl.domElement;
  const start = (e: PointerEvent) => { down = e.pointerId; lastX = e.clientX; vel = 0; el.setPointerCapture(e.pointerId); host.dataset.drag = '1'; };
  const move = (e: PointerEvent) => { if (down !== e.pointerId) return; const d = (e.clientX - lastX) * 0.009; lastX = e.clientX; yaw += d; vel = d * 60; set.wake(); };
  const end = (e: PointerEvent) => { if (down !== e.pointerId) return; down = null; delete host.dataset.drag; set.wake(); };
  if (!still) { el.style.touchAction = 'pan-y'; el.addEventListener('pointerdown', start); el.addEventListener('pointermove', move); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); }
  set.run((dt) => {
    if (spin < 1) { spin = Math.min(1, spin + dt / 1.15); if (next && spin > 0.36) { file.setFinish(next); thick = want = next.thick; file.pose({ explode: 0, write: 0, focus: 0, pen: 0 }); next = null; } }
    if (down === null) { yaw += vel * dt; vel *= Math.exp(-dt * 3.2); const home = Math.round(yaw / (Math.PI * 2)) * Math.PI * 2; if (Math.abs(vel) < 0.5) yaw += (home - yaw) * (1 - Math.exp(-dt * 2.6)); }
    if (Math.abs(want - thick) > 0.0005) { thick += (want - thick) * (1 - Math.exp(-dt * 10)); file.setThick(thick); }
    const e = spin < 0.5 ? 4 * spin ** 3 : 1 - (-2 * spin + 2) ** 3 / 2, tall = set.size.w / set.size.h < 0.9, s = still?.s ?? (tall ? Math.min(1.05, 1.5 * (set.size.w / set.size.h)) : 1.12);
    squash = 1 - Math.sin(Math.PI * spin) * 0.06;
    rig.rotation.set(tilt, rest + yaw + e * Math.PI * 2, still?.rz ?? 0); rig.scale.setScalar(s * squash); rig.position.set(set.size.w > 900 && !still ? shift : 0, still?.y ?? 0.12, 0);
    set.scene.environmentIntensity = 0.6; set.key.intensity = 1.7;
    set.shade.visible = true; set.shade.material.opacity = 0.62; set.shade.position.set(rig.position.x, rig.position.y - s * 1.62, -0.8); set.shade.scale.set(s * 3.1, s * 0.34, 1);
    return Math.abs(want - thick) > 0.0005 || spin < 1 || down !== null || Math.abs(vel) > 0.01 || Math.abs(yaw - Math.round(yaw / (Math.PI * 2)) * Math.PI * 2) > 0.001;
  });
  if (pages !== undefined) { thick = want = 0.05 + Math.min(100, pages) * 0.0052; file.setThick(thick); }
  requestAnimationFrame(() => requestAnimationFrame(() => onReady?.()));
  return {
    show(s: string) { next = of(s); if (spin >= 1) spin = 0; else spin = Math.min(spin, 0.3); set.wake(); },
    /** A fuller file for more pages. */
    pages(n: number) { want = 0.05 + Math.min(100, n) * 0.0052; set.wake(); },
    destroy() { file.dispose(); set.destroy(); },
  };
}
