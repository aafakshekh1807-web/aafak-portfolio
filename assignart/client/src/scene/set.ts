import * as THREE from 'three';
import { studioLight } from './file.ts';

/** Camera, lights and a renderer that draws only when asked, so a resting page costs nothing. */
export function createSet(host: HTMLElement, { maxDpr = 2, still = false, onError }: { maxDpr?: number; still?: boolean; onError?: () => void } = {}) {
  const gl = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.02;
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
  const el = gl.domElement; el.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; host.append(el);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 0.5, 60); camera.position.z = 12;
  scene.environment = studioLight(gl);
  const key = new THREE.DirectionalLight('#ffffff', 1.5); key.position.set(-3.5, 6, 7); key.castShadow = true;
  const small = innerWidth < 800; let ratio = maxDpr; key.shadow.mapSize.setScalar(small ? 1024 : 2048); key.shadow.radius = 7; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.025;
  Object.assign(key.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 1, far: 20 });
  const rim = new THREE.DirectionalLight('#dfe8ff', 0); rim.position.set(6, 3, -5); scene.add(key, rim);
  // A soft shadow on the table under the file.
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d')!, g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [at, a] of [[0, 0.5], [0.35, 0.3], [0.7, 0.07], [1, 0]] as const) g.addColorStop(at, `rgba(10,12,20,${a})`); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false })); shade.renderOrder = -1; scene.add(shade);

  // If a device cannot keep up, drop sharpness first, then shadows. Motion matters more than pixels.
  let slow = 0, count = 0, level = 0;
  const judge = (dt: number) => {
    slow += dt; if (++count < 24) return;
    const ms = (slow / count) * 1000; slow = count = 0;
    if (ms < 23 || level > 2 || still) return;
    level++; if (level === 3) { gl.shadowMap.enabled = false; key.castShadow = false; } else { ratio = level === 1 ? 1.35 : 1; fit(); }
  };
  let queued = 0, last = 0, seen = true, dead = false, step: (dt: number) => boolean = () => false;
  /** `step` moves things and says whether they are still moving. */
  const frame = (t: number) => { queued = 0; if (dead) return; if (last) judge(Math.min(0.1, (t - last) / 1000)); const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016), more = step(dt); gl.render(scene, camera); if (more && seen) { last = t; queued = requestAnimationFrame(frame); } else last = 0; };
  const wake = () => { if (!queued && seen && !dead) queued = requestAnimationFrame(frame); };
  const size = { w: 1, h: 1, portrait: false }, fit = () => {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    Object.assign(size, { w, h, portrait: w / h < 0.85 }); gl.setPixelRatio(Math.min(devicePixelRatio, ratio)); gl.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); wake();
  };
  const ro = new ResizeObserver(fit); ro.observe(host); fit();
  const io = new IntersectionObserver(([e]) => { seen = e!.isIntersecting && !document.hidden; wake(); }, { rootMargin: '80px' }); io.observe(host);
  const vis = () => { if (!document.hidden) { seen = true; wake(); } }; document.addEventListener('visibilitychange', vis);
  const lost = (e: Event) => { e.preventDefault(); onError?.(); }; el.addEventListener('webglcontextlost', lost);
  return {
    gl, scene, camera, key, rim, shade, size, wake, run: (f: typeof step) => { step = f; wake(); },
    destroy() { dead = true; cancelAnimationFrame(queued); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', vis); el.removeEventListener('webglcontextlost', lost); scene.environment?.dispose(); (shade.material as THREE.MeshBasicMaterial).map?.dispose(); shade.material.dispose(); shade.geometry.dispose(); gl.dispose(); gl.forceContextLoss(); el.remove(); },
  };
}
