import * as THREE from 'three';
import { createFile, FINISHES } from './file.ts';
import { loadFonts } from './paper.ts';
import { createSet } from './set.ts';

/** Development only: the family photo of all files, used as a still. */
export async function mountGroup(host: HTMLElement, only: string) {
  await loadFonts();
  const set = createSet(host, { maxDpr: 1 }); set.scene.remove(set.shade);
  const SETS: Record<string, [string, number, number, number][]> = {
    all: [['homework', -4.55, -0.5, 0.34], ['practical-file', -2.25, 0.1, 0.2], ['project-report', 0.05, 0.5, -0.2], ['project-file', 2.35, 0.1, -0.3], ['assignment', 4.6, -0.5, -0.42]],
    school: [['homework', -2.4, 0, 0.34], ['practical-file', 0, 0.5, -0.12], ['project-file', 2.45, 0, -0.4]],
    college: [['assignment', -1.35, -0.1, 0.36], ['project-report', 1.2, 0.35, -0.36]],
  };
  const spots = SETS[only] ?? SETS.all!;
  for (const [slug, x, z, ry] of spots) {
    const f = createFile(FINISHES[slug]!, { res: 1024 }); f.pose({ explode: 0, write: 0, focus: 0, pen: 0 });
    f.root.position.set(x, 0, z); f.root.rotation.y = ry; set.scene.add(f.root);
    const s = set.shade.clone(); s.position.set(x, -1.6, z - 0.4); s.scale.set(3.2, 0.36, 1); set.scene.add(s);
  }
  set.shade.material.opacity = 0.6; set.scene.environmentIntensity = 0.6; set.key.intensity = 1.7;
  Object.assign(set.key.shadow.camera, { left: -6, right: 6 }); set.key.shadow.camera.updateProjectionMatrix();
  set.camera.position.set(0, 0.35, 14); set.camera.lookAt(0, 0, 0); set.camera.fov = 17.5; set.camera.updateProjectionMatrix(); set.wake();
}
