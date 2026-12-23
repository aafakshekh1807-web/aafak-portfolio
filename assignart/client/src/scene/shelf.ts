import * as THREE from 'three';
import { createFile, FINISHES } from './file.ts';
import { loadFonts } from './paper.ts';
import { createSet } from './set.ts';

/** The last picture: five loose files fly in and stand themselves in a row. `progress` runs from 0 (loose) to 1 (in line). */
const ROW: [string, number, number, number][] = [['homework', -4.55, -0.5, 0.34], ['practical-file', -2.25, 0.1, 0.2], ['project-report', 0.05, 0.5, -0.2], ['project-file', 2.35, 0.1, -0.3], ['assignment', 4.6, -0.5, -0.42]];
//                 x     y     z    rx    ry    rz   when it leaves
const LOOSE = [[-8.5, 5.2, 2, 1.1, -2.6, 0.9, 0.12], [-4.8, 6.4, -2, -0.9, 2.4, -0.7, 0], [0.8, 7.4, 3, 1.3, -3.2, 0.5, 0.2], [5.2, 6.6, -1.5, -1, 2.8, 0.8, 0.06], [9, 5, 2, 0.8, -2.2, -1, 0.16]] as const;
const clamp = (v: number) => Math.min(1, Math.max(0, v)), ease = (t: number) => 1 - (1 - t) ** 3;
export async function mountShelf(host: HTMLElement, { progress, onReady, onError }: { progress: { current: number }; onReady?: () => void; onError?: () => void }) {
  await loadFonts();
  const set = createSet(host, { maxDpr: 1.75, onError }); set.scene.remove(set.shade); set.scene.environmentIntensity = 0.6; set.key.intensity = 1.7;
  Object.assign(set.key.shadow.camera, { left: -7, right: 7, top: 6 }); set.key.shadow.camera.updateProjectionMatrix();
  const files = ROW.map(([slug]) => { const f = createFile(FINISHES[slug]!, { res: innerWidth < 800 ? 384 : 640 }); f.pose({ explode: 0, write: 0, focus: 0, pen: 0 }); const shade = set.shade.clone(); shade.material = set.shade.material.clone(); set.scene.add(f.root, shade); return { ...f, shade, lift: 0 }; });
  const cam = set.camera; let at = progress.current, tx = 0, px = 0, over = -1; const ray = new THREE.Raycaster(), p2 = new THREE.Vector2();
  const move = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return; const r = host.getBoundingClientRect(); p2.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); tx = p2.x;
    ray.setFromCamera(p2, cam); over = Math.abs(p2.x) < 1 && Math.abs(p2.y) < 1 ? files.findIndex((f) => ray.intersectObject(f.root, true).length > 0) : -1; set.wake();
  };
  addEventListener('pointermove', move, { passive: true });
  await set.gl.compileAsync(set.scene, cam).catch(() => {});
  set.run((dt) => {
    at += (progress.current - at) * (1 - Math.exp(-dt * 8)); px += (tx - px) * (1 - Math.exp(-dt * 5)); let busy = Math.abs(progress.current - at) > 0.0005 || Math.abs(tx - px) > 0.002;
    // On a phone the row does not fit, so the camera shows its middle three.
    const wide = set.size.w / set.size.h; cam.fov = 17.5; cam.position.set(0, 0.35 + (1 - at) * 0.4, wide < 1.5 ? 17 : Math.max(15.6, 15 * (2.35 / wide))); cam.lookAt(0, 0.12, 0); cam.updateProjectionMatrix();
    files.forEach((f, i) => {
      const [, x, z, ry] = ROW[i]!, a = LOOSE[i]!, raw = clamp((at - a[6]) / 0.78), t = ease(raw), hop = Math.sin(clamp((raw - 0.86) / 0.14) * Math.PI) * 0.07;
      const up = i === over && at > 0.9 ? 1 : 0; f.lift += (up - f.lift) * (1 - Math.exp(-dt * 11)); if (Math.abs(up - f.lift) > 0.003) busy = true;
      f.root.position.set(x + (a[0] - x) * (1 - t), a[1] * (1 - t) + hop + f.lift * 0.3, z + (a[2] - z) * (1 - t) + f.lift * 0.35); f.root.rotation.set(a[3] * (1 - t) - f.lift * 0.05, ry + (a[4] - ry) * (1 - t) + px * 0.13 - f.lift * ry * 0.7, a[5] * (1 - t));
      f.shade.position.set(f.root.position.x, -1.6, z - 0.4); f.shade.scale.set(3.2, 0.36, 1); (f.shade.material as THREE.MeshBasicMaterial).opacity = 0.6 * t ** 4 * (1 - f.lift * 0.35);
    });
    return busy;
  });
  requestAnimationFrame(() => requestAnimationFrame(() => onReady?.()));
  return { wake: set.wake, destroy() { removeEventListener('pointermove', move); files.forEach((f) => { f.dispose(); (f.shade.material as THREE.Material).dispose(); }); set.destroy(); } };
}
