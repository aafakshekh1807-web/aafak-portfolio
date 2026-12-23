import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createFile, FINISHES } from './file.ts';
import { loadFonts } from './paper.ts';
import { createSet } from './set.ts';

/**
 * A small model of Jodhpur that plays the four steps of an order: the brief flies in, the price appears,
 * the file is made, and a scooter takes it home. Everything on screen is worked out from one number, `t` (0 to 4).
 */
export const SECONDS = [5.2, 4.4, 5.6, 6.4] as const;
const STUDIO = new THREE.Vector3(-5, 0, 0.7), HOME = new THREE.Vector3(5.2, 0, 0.5), HILL = new THREE.Vector3(0.6, 0, -3.3);
const ROAD = new THREE.CatmullRomCurve3([[-7.9, 2.5], [-5, 2.45], [-2.6, 2.9], [-0.4, 2.2], [1.6, 1.5], [3.4, 2.05], [5.2, 2.4], [7.9, 2.3]].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
const FROM = 0.185, TO = 0.835; // where on the road the scooter starts and stops

const clamp = (v: number) => Math.min(1, Math.max(0, v)), part = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
const inOut = (t: number) => t * t * t * (t * (t * 6 - 15) + 10), out = (t: number) => 1 - (1 - t) ** 4;
/** Lands a little past the mark and settles, like something with weight. */
const land = (t: number) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
const random = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

//                    at    x     y     z   dist  turn  tilt
const CAMERA: number[][] = [
  [0.0, 5.1, 1.0, 0.8, 15, 0.3, 0.34], [0.12, 5.1, 1.0, 0.8, 15, 0.28, 0.34], [0.5, 0.2, 1.3, 0, 25, 0, 0.4], [0.88, -4.7, 1.6, 0.8, 16, -0.3, 0.3],
  [1.15, -4.4, 2.3, 0.8, 15.5, -0.26, 0.22], [2.0, -4.4, 2.35, 0.8, 16, -0.12, 0.22], [2.9, -4.4, 2.2, 0.9, 15.5, -0.34, 0.22],
  [3.12, -4, 1.0, 1.4, 14, -0.3, 0.34], [3.4, 0, 0.9, 1.4, 17, 0.02, 0.4], [3.68, 5, 1.3, 1, 14.5, 0.32, 0.3], [4.0, 5.1, 1.3, 0.9, 14.5, 0.26, 0.3],
];
function cameraAt(t: number) {
  let i = 0; while (i < CAMERA.length - 2 && t > CAMERA[i + 1]![0]!) i++;
  const a = CAMERA[i]!, b = CAMERA[i + 1]!, u = inOut(part(t, a[0]!, b[0]!));
  return a.slice(1).map((v, n) => v + (b[n + 1]! - v) * u);
}

export interface CityOptions { /** Scroll drives the clock: a number from 0 to 4. Without it the city plays by itself. */ time?: { current: number }; /** Moves the picture down to leave room for words, as a share of the screen height, and steps back by a factor. */ aside?: (portrait: boolean) => [down: number, back: number]; start?: number; playing?: boolean; still?: boolean; onTime?: (step: number, done: number) => void; onReady?: () => void; onError?: () => void }
export async function mountCity(host: HTMLElement, { time, aside, start = 0, playing = true, still = false, onTime, onReady, onError }: CityOptions = {}) {
  await Promise.all([loadFonts(), document.fonts.load('700 40px "Inter Variable"', '₹A').catch(() => {})]);
  const set = createSet(host, { maxDpr: still ? 1 : 1.75, still, onError }), { scene, camera, key } = set, bin: { dispose(): void }[] = [], keep = <T extends { dispose(): void }>(x: T) => (bin.push(x), x);
  camera.near = 2; camera.far = 70; set.shade.visible = false;
  scene.environmentIntensity = 0.62; key.intensity = 2.1; key.position.set(-7, 11, 9); key.shadow.radius = 5; key.shadow.normalBias = 0.04;
  Object.assign(key.shadow.camera, { left: -11, right: 11, top: 8, bottom: -8, near: 1, far: 34 }); key.shadow.camera.updateProjectionMatrix();

  const mat = (color: string, rest: THREE.MeshStandardMaterialParameters = {}) => keep(new THREE.MeshStandardMaterial({ color, roughness: 0.82, ...rest }));
  const white = mat('#ffffff'), blue = mat('#1a4fe0', { roughness: 0.45 }), ink = mat('#17181c', { roughness: 0.5 }), gold = mat('#ffb21a', { roughness: 0.5 }), steel = mat('#d4d7de', { metalness: 1, roughness: 0.25 });
  const box = keep(new RoundedBoxGeometry(1, 1, 1, innerWidth < 800 ? 1 : 2, 0.035)), cube = keep(new THREE.BoxGeometry(1, 1, 1)), dome = keep(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2)), ball = keep(new THREE.SphereGeometry(1, 28, 20)), tube = keep(new THREE.CylinderGeometry(1, 1, 1, 28)), rock = keep(new THREE.IcosahedronGeometry(1, 1));
  const mesh = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, at: number[], size: number[], turn: number[] = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.position.fromArray(at); o.scale.fromArray(size); o.rotation.set(turn[0]!, turn[1]!, turn[2]!); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  /** Many copies of one shape in a single draw call, each with its own colour. */
  const many = (g: THREE.BufferGeometry, rows: [number[], number[], string, number?][], flat = false) => {
    const o = new THREE.InstancedMesh(g, mat('#ffffff', { flatShading: flat }), rows.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    rows.forEach(([p, s, c, turn], i) => { o.setMatrixAt(i, m.compose(new THREE.Vector3().fromArray(p), q.setFromAxisAngle(up, turn ?? 0), new THREE.Vector3().fromArray(s))); o.setColorAt(i, new THREE.Color(c)); });
    o.castShadow = o.receiveShadow = true; scene.add(o); keep(o); return o;
  };

  // The ground, the road and the painted line on it.
  mesh(scene, keep(new RoundedBoxGeometry(17, 0.7, 9.6, 5, 0.34)), mat('#f0dfc6'), [0, -0.35, -0.6], [1, 1, 1]);
  const N = 120, wide = 0.52, ribbon: number[] = [], index: number[] = [];
  for (let i = 0; i <= N; i++) { const p = ROAD.getPointAt(i / N), d = ROAD.getTangentAt(i / N); ribbon.push(p.x - d.z * wide, 0.012, p.z + d.x * wide, p.x + d.z * wide, 0.012, p.z - d.x * wide); if (i < N) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); }
  const road = keep(new THREE.BufferGeometry()); road.setAttribute('position', new THREE.Float32BufferAttribute(ribbon, 3)); road.setIndex(index); road.computeVertexNormals();
  const tar = mesh(scene, road, mat('#737a8c', { side: THREE.DoubleSide }), [0, 0, 0], [1, 1, 1]); tar.castShadow = false;
  many(cube, Array.from({ length: 21 }, (_, i) => { const u = 0.03 + i * 0.047, p = ROAD.getPointAt(u), d = ROAD.getTangentAt(u); return [[p.x, 0.016, p.z], [0.3, 0.012, 0.045], '#ffffff', Math.atan2(-d.z, d.x)]; }));

  // Blue houses, packed the way the old city is.
  const r = random(20), walls: [number[], number[], string, number?][] = [], roofs: typeof walls = [], holes: typeof walls = [], domes: typeof walls = [], leaves: typeof walls = [], trunks: typeof walls = [];
  const BLUES = ['#5c8ff0', '#7ba6f6', '#9dbff9', '#4478e4', '#bcd3fb', '#6f9bf2', '#dce8fd'], roadAt = Array.from({ length: 60 }, (_, i) => ROAD.getPointAt(i / 59));
  const house = (x: number, z: number, w: number, d: number, h: number, c: string) => {
    walls.push([[x, h / 2, z], [w, h, d], c]); roofs.push([[x, h + 0.02, z], [w + 0.07, 0.07, d + 0.07], '#f4f8ff']);
    const cols = w > 0.95 ? [-0.27, 0, 0.27] : [-0.22, 0.22];
    for (let y = 0.34; y < h - 0.16; y += 0.42) cols.forEach((k, i) => { const door = y < 0.4 && i === 1; holes.push([[x + k * w, door ? 0.2 : y + 0.05, z + d / 2], [door ? 0.2 : 0.14, door ? 0.4 : 0.2, 0.05], door ? '#8a5a34' : '#24468f']); });
    if (r() > 0.52) { const s = 0.5 + r() * 0.16, up = 0.3 + r() * 0.3; walls.push([[x + (r() - 0.5) * w * 0.3, h + up / 2, z - d * 0.1], [w * s, up, d * s], c]); roofs.push([[x, h + up + 0.02, z - d * 0.1], [w * s + 0.1, 0.05, d * s + 0.05], '#f4f8ff']); }
    else if (r() > 0.6) domes.push([[x - w * 0.18, h + 0.06, z], [0.2, 0.24, 0.2], '#ffffff']);
  };
  const tree = (x: number, z: number, s: number) => { trunks.push([[x, 0.2 * s, z], [0.05 * s, 0.42 * s, 0.05 * s], '#8a6242']); leaves.push([[x, 0.62 * s, z], [0.3 * s, 0.34 * s, 0.3 * s], '#3f9d6d', r() * 3], [[x + 0.14 * s, 0.5 * s, z + 0.08 * s], [0.2 * s, 0.2 * s, 0.2 * s], '#57b583', r() * 3]); };
  const clear = (x: number, z: number, space: number) => roadAt.every((p) => Math.hypot(p.x - x, p.z - z) > space) && Math.hypot(STUDIO.x - x, (STUDIO.z - z) * 0.95) > 1.75 && Math.hypot(HOME.x - x, (HOME.z - z) * 0.95) > 1.5 && Math.hypot((HILL.x - x) * 0.62, HILL.z - z) > 1.62;
  for (let z = -4.75; z < 1.6; z += 1.02) for (let x = -7.7; x < 7.9; x += 1.12) {
    const px = x + (r() - 0.5) * 0.24, pz = z + (r() - 0.5) * 0.2, w = 0.82 + r() * 0.22, h = 0.62 + r() * 0.75 + Math.max(0, -z) * 0.13, c = BLUES[Math.floor(r() * BLUES.length)]!;
    if (!clear(px, pz, 1.12)) continue;
    if (r() > 0.9) tree(px, pz, 1.15); else house(px, pz, w, 0.78 + r() * 0.14, h, c);
  }
  for (const [x, z, s] of [[-7.4, 3.6, 1.2], [-3.1, 3.75, 1], [-0.9, 3.45, 1.25], [1.7, 2.9, 1.1], [2.5, 3.4, 1.35], [4, 3.5, 0.95], [7.4, 3.5, 1.2], [-3.3, 1.75, 0.95], [6.9, 1.2, 1], [-6.9, 1.3, 1.1]] as const) tree(x, z, s);

  // The fort on its rock.
  const ROCK = ['#c08a63', '#b17d58', '#cc9870'];
  many(rock, [[[0, 0, 0], [2.5, 1.15, 1.35]], [[-1.7, 0, 0.3], [1.3, 0.75, 1]], [[1.8, 0, 0.35], [1.25, 0.8, 1]], [[0.4, 0, 0.8], [1.5, 0.6, 0.8]]].map(([p, s], i) => [[HILL.x + p![0]!, 0, HILL.z + p![2]!], s!, ROCK[i % 3]!, i] as [number[], number[], string, number]), true);
  const fx = HILL.x, fz = HILL.z, SAND = '#dda877', PALE = '#ecc398';
  many(box, [[[fx, 1.45, fz], [3, 1.1, 1.1], SAND], [[fx - 0.5, 2.15, fz - 0.05], [1.5, 0.7, 0.85], PALE], [[fx + 0.85, 2.05, fz], [0.8, 0.5, 0.8], SAND], ...Array.from({ length: 12 }, (_, i) => [[fx - 1.38 + i * 0.25, 2.05, fz + 0.5], [0.13, 0.14, 0.12], PALE] as [number[], number[], string])]);
  many(cube, Array.from({ length: 9 }, (_, i) => [[fx - 1.2 + i * 0.3, i % 3 === 1 ? 1.62 : 1.5, fz + 0.56], [0.1, 0.26, 0.04], '#8d5d3a'] as [number[], number[], string]));
  many(tube, [[-1.5, 0.42], [1.5, 0.42], [-0.05, 0.36]].map(([x, s]) => [[fx + x!, 1.45, fz + 0.45], [s!, 1.35, s!], SAND]));
  domes.push([[fx - 0.5, 2.5, fz], [0.34, 0.4, 0.34], '#f7dcba'], [[fx + 0.85, 2.3, fz], [0.26, 0.32, 0.26], '#f7dcba'], [[fx - 1.5, 2.12, fz + 0.45], [0.36, 0.36, 0.36], '#f7dcba'], [[fx + 1.5, 2.12, fz + 0.45], [0.36, 0.36, 0.36], '#f7dcba']);

  many(box, walls); many(box, roofs); const panes = many(cube, holes); const lamps = holes.filter(([, s]) => s[0] === 0.14 && r() > 0.42);
  const lit = new THREE.InstancedMesh(cube, keep(new THREE.MeshBasicMaterial({ color: '#ffcf70', transparent: true, opacity: 0, toneMapped: false })), lamps.length); keep(lit); scene.add(lit);
  { const m = new THREE.Matrix4(); lamps.forEach(([p, s], i) => lit.setMatrixAt(i, m.compose(new THREE.Vector3(p[0], p[1], p[2]! + 0.006), new THREE.Quaternion(), new THREE.Vector3().fromArray(s)))); panes.castShadow = false; } many(dome, domes); many(tube, trunks); many(rock, leaves, true);

  // The AssignArt studio and the student's home stand out by colour.
  const art = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => { const el = document.createElement('canvas'); el.width = w; el.height = h; draw(el.getContext('2d')!); const x = keep(new THREE.CanvasTexture(el)); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x; };
  const mark = (c: CanvasRenderingContext2D, x: number, y: number, s: number) => { c.save(); c.translate(x, y); c.scale(s / 64, s / 64); c.fill(new Path2D('M32 13 50 51H39.2l-2.3-5.900h-9.800L24.800 51H14zm0 14.800-3.100 9.200h6.200z'), 'evenodd'); c.restore(); };
  const plane = keep(new THREE.PlaneGeometry(1, 1)), studio = new THREE.Group(), home = new THREE.Group(); studio.position.copy(STUDIO); home.position.copy(HOME); scene.add(studio, home);
  mesh(studio, box, white, [0, 0.8, 0], [2.3, 1.6, 1.5]); mesh(studio, box, blue, [0, 1.63, 0], [2.42, 0.12, 1.62]); mesh(studio, box, blue, [0, 0.98, 0.86], [2.1, 0.09, 0.34], [0.25, 0, 0]);
  for (const x of [-0.72, 0.72]) mesh(studio, box, mat('#9fc0ff', { roughness: 0.2, emissive: '#ffe7ad', emissiveIntensity: 0.35 }), [x, 0.5, 0.75], [0.6, 0.56, 0.05]);
  mesh(studio, box, mat('#173d9c'), [0, 0.42, 0.75], [0.46, 0.84, 0.06]);
  mesh(studio, plane, keep(new THREE.MeshStandardMaterial({ roughness: 0.6, transparent: true, map: art(1024, 192, (c) => { c.fillStyle = '#1a4fe0'; mark(c, 90, -10, 210); c.fillStyle = '#1d1d1f'; c.font = '700 132px "Inter Variable", system-ui, sans-serif'; c.letterSpacing = '-6px'; c.fillText('AssignArt', 300, 143); }) })), [-0.02, 1.29, 0.762], [1.9, 0.356, 1]);
  mesh(home, box, gold, [0, 0.66, 0], [1.5, 1.32, 1.25]); mesh(home, box, white, [0, 1.34, 0], [1.6, 0.09, 1.35]); mesh(home, box, gold, [-0.3, 1.62, -0.15], [0.8, 0.5, 0.8]); mesh(home, box, white, [-0.3, 1.89, -0.15], [0.9, 0.07, 0.9]);
  mesh(home, box, mat('#a5521f'), [0.32, 0.4, 0.63], [0.4, 0.8, 0.05]); mesh(home, box, white, [0.32, 0.05, 0.78], [0.6, 0.1, 0.28]); for (const x of [-0.42]) mesh(home, box, mat('#24468f'), [x, 0.66, 0.63], [0.5, 0.42, 0.05]);

  // The brief: a paper plane and the dotted line it leaves.
  const fold = keep(new THREE.BufferGeometry()); fold.setAttribute('position', new THREE.Float32BufferAttribute([1, 0, 0, -0.75, 0.12, -0.78, -0.75, 0, -0.08, 1, 0, 0, -0.75, 0, 0.08, -0.75, 0.12, 0.78, 1, 0, 0, -0.75, 0, -0.08, -0.75, -0.36, 0, 1, 0, 0, -0.75, -0.36, 0, -0.75, 0, 0.08], 3)); fold.computeVertexNormals();
  const glider = new THREE.Group(); mesh(glider, fold, mat('#ffffff', { side: THREE.DoubleSide, roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.25 }), [0, 0, 0], [0.62, 0.62, 0.62]); scene.add(glider);
  const arc = new THREE.CubicBezierCurve3(new THREE.Vector3(5, 1.9, 0.6), new THREE.Vector3(3.6, 6.2, 1.4), new THREE.Vector3(-1.2, 5.6, 1.6), new THREE.Vector3(-4.8, 1.95, 1)), DOTS = 46;
  const dots = new THREE.InstancedMesh(ball, keep(new THREE.MeshBasicMaterial({ color: '#1a4fe0' })), DOTS); dots.frustumCulled = false; keep(dots); scene.add(dots);

  // The price: a card with its lines, and a coin.
  const price = new THREE.Group(); scene.add(price);
  mesh(price, keep(new RoundedBoxGeometry(1.75, 2.15, 0.1, 4, 0.05)), white, [0, 0, 0], [1, 1, 1]);
  const bill = mesh(price, plane, keep(new THREE.MeshStandardMaterial({ roughness: 0.7, transparent: true, map: art(640, 786, (c) => {
    c.fillStyle = '#1a4fe0'; c.beginPath(); c.roundRect(56, 60, 104, 104, 24); c.fill(); c.fillStyle = '#fff'; mark(c, 56, 60, 104); c.fillStyle = '#d5dae6';
    for (const [y, a, b] of [[230, 210, 92], [310, 270, 74], [390, 170, 104]] as const) { c.beginPath(); c.roundRect(56, y, a, 26, 13); c.roundRect(584 - b, y, b, 26, 13); c.fill(); }
    c.fillRect(56, 470, 528, 4); c.fillStyle = '#1d1d1f'; c.font = '700 210px "Inter Variable", system-ui, sans-serif'; c.fillText('₹', 50, 692); c.fillStyle = '#1a4fe0'; c.beginPath(); c.roundRect(250, 560, 334, 116, 58); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 17; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(382, 620); c.lineTo(408, 646); c.lineTo(456, 594); c.stroke();
  }) })), [0, 0, 0.056], [1.7, 2.088, 1]); bill.castShadow = false;
  const coin = new THREE.Group(); scene.add(coin); mesh(coin, tube, mat('#ffb21a', { metalness: 0.55, roughness: 0.32 }), [0, 0, 0], [0.42, 0.1, 0.42], [Math.PI / 2, 0, 0]);
  const face = keep(new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.5, map: art(256, 256, (c) => { c.strokeStyle = c.fillStyle = '#8a5200'; c.lineWidth = 9; c.beginPath(); c.arc(128, 128, 104, 0, 7); c.stroke(); c.font = '700 138px "Inter Variable", system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('₹', 128, 178); }) }));
  mesh(coin, plane, face, [0, 0, 0.052], [0.8, 0.8, 1]).castShadow = false; mesh(coin, plane, face, [0, 0, -0.052], [0.8, 0.8, 1], [0, Math.PI, 0]).castShadow = false;

  // The file itself, the same one as in the film.
  const file = createFile(FINISHES['practical-file']!, { full: true, res: 640 }); scene.add(file.root);

  // The scooter and its rider, facing +x.
  const ride = new THREE.Group(), scooter = new THREE.Group(); ride.add(scooter); scene.add(ride);
  const wheel = keep(new THREE.TorusGeometry(0.15, 0.062, 14, 32)), wheels = [-0.4, 0.44].map((x) => { const g = new THREE.Group(); g.position.set(x, 0.21, 0); mesh(g, wheel, ink, [0, 0, 0], [1, 1, 1]); mesh(g, tube, steel, [0, 0, 0], [0.09, 0.07, 0.09], [Math.PI / 2, 0, 0]); mesh(g, box, steel, [0, 0, 0], [0.26, 0.035, 0.05]); scooter.add(g); return g; });
  mesh(scooter, box, blue, [0.02, 0.27, 0], [0.56, 0.09, 0.27]); mesh(scooter, ball, blue, [-0.33, 0.4, 0], [0.33, 0.21, 0.17]); mesh(scooter, box, ink, [-0.26, 0.6, 0], [0.5, 0.09, 0.24]);
  mesh(scooter, box, blue, [0.35, 0.5, 0], [0.09, 0.56, 0.32], [0, 0, 0.28]); mesh(scooter, tube, steel, [0.28, 0.83, 0], [0.022, 0.5, 0.022], [Math.PI / 2, 0, 0]); mesh(scooter, ball, mat('#fff6d8', { emissive: '#ffe08a', emissiveIntensity: 0.9 }), [0.38, 0.72, 0], [0.07, 0.07, 0.07]); mesh(scooter, ball, blue, [0.45, 0.35, 0], [0.18, 0.09, 0.1]);
  const shirt = mat('#ffffff'), skin = mat('#a9714b'), jeans = mat('#27365f');
  const limb = keep(new THREE.CapsuleGeometry(1, 2, 6, 14)); mesh(scooter, limb, shirt, [-0.13, 0.9, 0], [0.13, 0.12, 0.15], [0, 0, -0.12]);
  for (const z of [-0.13, 0.13]) { mesh(scooter, limb, shirt, [0.08, 0.93, z * 1.15], [0.042, 0.1, 0.042], [0, 0, 1.25]); mesh(scooter, limb, jeans, [0.02, 0.62, z * 0.8], [0.062, 0.085, 0.062], [0, 0, 1.4]); mesh(scooter, limb, jeans, [0.18, 0.46, z * 0.8], [0.052, 0.08, 0.052], [0, 0, -0.15]); }
  mesh(scooter, ball, skin, [-0.07, 1.2, 0], [0.115, 0.13, 0.115]); mesh(scooter, ball, blue, [-0.09, 1.27, 0], [0.17, 0.155, 0.165]); mesh(scooter, box, ink, [0.05, 1.24, 0], [0.07, 0.08, 0.2]);
  const crate = new THREE.Group(); crate.position.set(-0.55, 0.88, 0); scooter.add(crate); mesh(crate, box, gold, [0, 0, 0], [0.44, 0.46, 0.46]); mesh(crate, box, mat('#e09500'), [0, 0.24, 0], [0.47, 0.06, 0.49]);
  const badge = keep(new THREE.MeshStandardMaterial({ roughness: 0.6, transparent: true, map: art(128, 128, (c) => { c.fillStyle = '#1d1d1f'; mark(c, 0, 0, 128); }) })); mesh(crate, plane, badge, [0, -0.02, 0.236], [0.36, 0.36, 1]).castShadow = false; mesh(crate, plane, badge, [0, -0.02, -0.236], [0.36, 0.36, 1], [0, Math.PI, 0]).castShadow = false;

  // Arrival: a pin over the house and rings on the ground.
  const pin = new THREE.Group(); scene.add(pin); mesh(pin, keep(new THREE.LatheGeometry([[0, 0], [0.05, 0.08], [0.17, 0.36], [0.36, 0.72], [0.42, 1.0], [0.36, 1.24], [0.2, 1.39], [0, 1.43]].map(([x, y]) => new THREE.Vector2(x, y)), 40)), blue, [0, 0, 0], [1, 1, 1]); mesh(pin, tube, white, [0, 0.98, 0], [0.19, 0.86, 0.19], [Math.PI / 2, 0, 0]);
  const circle = keep(new THREE.RingGeometry(0.92, 1, 64)), rings = [0, 1].map(() => { const o = new THREE.Mesh(circle, keep(new THREE.MeshBasicMaterial({ color: '#1a4fe0', transparent: true, depthWrite: false }))); o.rotation.x = -Math.PI / 2; o.position.set(HOME.x, 0.03, HOME.z + 0.2); scene.add(o); return o; });

  // Kites, because the sky over the old city always has some.
  const kite = keep(new THREE.BufferGeometry()); kite.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.5, 0, -0.4, 0.05, 0.06, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0.4, 0.05, 0.06, -0.4, 0.05, 0.06, 0, -0.5, 0, 0, 0, 0, 0, 0, 0, 0, -0.5, 0, 0.4, 0.05, 0.06], 3)); kite.computeVertexNormals();
  const kites = [['#ff8fa8', -2.4, 4.3, -3.6, 0.85], ['#ffb21a', 3.5, 4.0, -3, 0.75], ['#57cf9c', 6.4, 3.7, -3.4, 0.6]].map(([c, x, y, z, s]) => { const o = mesh(scene, kite, mat(c as string, { side: THREE.DoubleSide }), [x as number, y as number, z as number], [s as number, s as number, s as number]); o.castShadow = false; return { o, x: x as number, y: y as number }; });

  // Evening comes while the scooter is on its way: a low warm sun, then blue air and lit windows.
  const noon = new THREE.Color('#ffffff'), gold2 = new THREE.Color('#ffb066'), sunAt = new THREE.Vector3(-7, 11, 9), low = new THREE.Vector3(-10, 5.2, 6.5);
  const beam = new THREE.Mesh(keep(new THREE.ConeGeometry(0.42, 1.7, 24, 1, true).translate(0, -0.85, 0).rotateZ(Math.PI / 2)), keep(new THREE.MeshBasicMaterial({ color: '#ffe9b0', map: art(8, 128, (c) => { const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 8, 128); }), transparent: true, opacity: 0, depthWrite: false }))); beam.castShadow = false; beam.position.set(0.42, 0.7, 0); beam.rotation.z = -0.16; scooter.add(beam);
  const air = new THREE.HemisphereLight('#7d86ff', '#c46a7a', 0); scene.add(air);
  const evening = (e: number) => {
    air.intensity = e * 0.85;
    key.color.copy(noon).lerp(gold2, Math.min(1, e * 1.6)); key.intensity = 2.1 - e * 1.15; key.position.copy(sunAt).lerp(low, e); scene.environmentIntensity = 0.62 - e * 0.4;
    lit.material.opacity = part(e, 0.35, 0.9); lit.visible = e > 0.35; beam.material.opacity = e * 0.75; beam.visible = e > 0.05;
  };

  let t = start, clock = 0, run = playing, u = 1, told = -1, cam = cameraAt(start), first = true;
  const v = new THREE.Vector3(), v2 = new THREE.Vector3(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3();
  function pose(dt: number) {
    const step = Math.min(3, Math.floor(t)), p = t - step, near = (n: number) => 1 - Math.exp(-dt * n);
    // 0: the plane
    const fly = step === 0 ? part(p, 0.14, 0.84) : 1, e = inOut(fly), show = step === 0 ? out(part(p, 0.04, 0.14)) * (1 - part(p, 0.84, 0.88)) : 0;
    glider.visible = show > 0.01; arc.getPointAt(e, v); arc.getTangentAt(Math.min(0.999, e), v2); glider.position.copy(v); glider.scale.setScalar(show * 1.55); glider.rotation.set(Math.sin(e * 9) * 0.3 * (1 - e), Math.atan2(-v2.z, v2.x), 0, 'YZX'); glider.rotation.z = Math.asin(v2.y);
    const fade = step === 0 ? 1 - part(p, 0.86, 1) : 0;
    for (let i = 0; i < DOTS; i++) { const at = i / DOTS, s = fade * 0.042 * clamp((e - at - 0.03) * 24); arc.getPointAt(at, v); dots.setMatrixAt(i, m4.compose(v, q.identity(), one.setScalar(Math.max(1e-5, s)))); }
    dots.visible = fade > 0; dots.instanceMatrix.needsUpdate = true;
    const thud = step === 0 ? Math.sin(part(p, 0.84, 0.98) * Math.PI) * 0.055 : step === 2 ? Math.sin(part(p, 0.1, 0.9) * Math.PI * 6) * 0.012 : 0; studio.scale.set(1 + thud * 0.6, 1 - thud, 1 + thud * 0.6);
    // 1: the price
    const pop = step === 1 ? land(part(p, 0.04, 0.2)) * (1 - inOut(part(p, 0.9, 1))) : 0, flip = part(p, 0.3, 0.62);
    price.visible = pop > 0.01; price.position.set(STUDIO.x - 0.35, 1.75 + pop * 1.35 + Math.sin(clock * 1.6) * 0.04, 1.1); price.scale.setScalar(Math.max(0.01, pop)); price.rotation.set(-0.06, cam[4]! * 0.9 + (1 - pop) * 1.3, 0);
    const c = step === 1 ? clamp(flip * 8) * (1 - inOut(part(p, 0.88, 0.97))) : 0; coin.visible = c > 0.01; coin.scale.setScalar(Math.max(0.01, c * 1.25)); coin.position.set(STUDIO.x + 0.95, 2.35 + Math.sin(flip * Math.PI) * 1.5, 1.75); coin.rotation.set(0, cam[4]! + (1 - out(flip)) * Math.PI * 5, 0);
    // 2: the file, then down into the crate
    const into = inOut(part(p, 0.84, 0.97)), grow = step === 2 ? out(part(p, 0.02, 0.16)) * (1 - into * 0.94) : 0, built = inOut(part(p, 0.2, 0.68));
    file.root.visible = step === 2 && into < 0.995; ride.updateMatrixWorld(); crate.getWorldPosition(v2);
    file.root.position.set(STUDIO.x + 0.1, 3.05 + Math.sin(clock * 1.6) * 0.04 * (1 - into) + Math.sin(into * Math.PI) * 0.5, 1).lerp(v2, into); file.root.scale.setScalar(Math.max(0.01, grow * 0.74)); file.root.rotation.set(0.2 * (1 - built), -1 + built * 0.55 + inOut(part(p, 0.66, 0.86)) * Math.PI * 2, 0);
    file.pose({ explode: 1 - built, focus: 0, write: 5 + part(p, 0.05, 0.6) * 11.9, pen: 0 });
    // 3: the drive, and the way back while the next brief flies in
    const want = step === 3 ? inOut(part(p, 0.06, 0.62)) : step === 0 ? 1 - inOut(part(p, 0.05, 0.9)) : 0, before = u; u = first || Math.abs(want - u) < 0.12 ? want : u + (want - u) * near(4);
    const at = FROM + (TO - FROM) * u, speed = clamp(Math.abs(u - before) / Math.max(0.001, dt) * 3), back = step === 0; ROAD.getPointAt(at, v); ROAD.getTangentAt(at, v2); const side = back ? -0.24 : 0.24;
    ride.position.set(v.x - v2.z * side, 0.02, v.z + v2.x * side); const heading = Math.atan2(-v2.z, v2.x) + (back ? Math.PI : 0); ride.rotation.y = heading;
    ride.scale.setScalar(1.08); scooter.position.y = Math.abs(Math.sin(at * 260)) * 0.018 * speed; scooter.rotation.z = step === 3 ? Math.sin(part(p, 0.04, 0.2) * Math.PI) * 0.09 - Math.sin(part(p, 0.52, 0.66) * Math.PI) * 0.06 : 0; wheels.forEach((w) => { w.rotation.z = (back ? 1 : -1) * at * 72; });
    const gulp = step === 2 ? Math.sin(part(p, 0.94, 1) * Math.PI) * 0.16 : 0; crate.scale.set(1 + gulp, 1 - gulp, 1 + gulp);
    const drop = step === 3 ? part(p, 0.62, 0.74) : 0; pin.visible = drop > 0 && t < 3.985; pin.position.set(HOME.x + 0.25, 1.62 + (1 - land(drop)) * 2.6 + (drop === 1 ? Math.abs(Math.sin((p - 0.74) * 16)) * 0.13 * (1 - part(p, 0.74, 0.95)) : 0), HOME.z + 0.3); pin.rotation.y = cam[4]! + (1 - out(drop)) * 3; pin.scale.setScalar(Math.max(0.01, Math.min(1, drop * 5) * (1 - part(p, 0.96, 0.985))) * 0.95);
    rings.forEach((o, i) => { const k = step === 3 ? (part(p, 0.72, 0.98) * 2 + i * 0.5) % 1 : 0, on = step === 3 && p > 0.72; o.visible = on; o.scale.setScalar(1 + out(k) * 1.5); o.material.opacity = (1 - k) * 0.75 * (1 - part(p, 0.9, 0.98)); });
    // On a phone the words sit where the kites fly.
    kites.forEach(({ o, x, y }, i) => { o.visible = !(time && set.size.portrait) && !(still && t > 3); o.position.x = x + Math.sin(clock * 0.5 + i * 2) * 0.3; o.position.y = y + Math.sin(clock * 0.8 + i) * 0.16; o.rotation.set(-0.35, 0.2, Math.sin(clock * 0.9 + i * 1.7) * 0.28); });
    // The camera follows with a little weight, so a jump between steps is a move and not a cut.
    const goal = cameraAt(t), k = first ? 1 : near(4.2); cam = cam.map((c0, i) => c0 + (goal[i]! - c0) * k);
    const [x, y, z, dist, turn, tilt] = cam as [number, number, number, number, number, number], ratio = set.size.w / set.size.h, d = dist * Math.min(1.5, Math.max(1, 1.45 / ratio) ** 0.75) * (aside?.(set.size.portrait)[1] ?? 1);
    camera.position.set(x + Math.sin(turn) * Math.cos(tilt) * d, y + Math.sin(tilt) * d, z + Math.cos(turn) * Math.cos(tilt) * d); camera.lookAt(x, y, z);
    evening(inOut(part(t, 2.95, 3.62)) * (time ? 1 : 1 - part(t, 3.92, 4)));
    first = false;
    return goal.some((g, i) => Math.abs(g - cam[i]!) > 0.002) || Math.abs(want - u) > 0.002;
  }
  let framed = '';
  const frame = () => { const [down] = aside?.(set.size.portrait) ?? [0], id = `${set.size.w}x${set.size.h}`; if (id === framed) return; framed = id; if (down) camera.setViewOffset(set.size.w, set.size.h, 0, -down * set.size.h, set.size.w, set.size.h); };
  camera.updateProjectionMatrix(); pose(0.016); frame();
  if (!still) await set.gl.compileAsync(scene, camera).catch(() => {});
  let fresh = true;
  set.run((dt) => {
    frame();
    if (time) { clock += dt; t = fresh ? time.current : t + (time.current - t) * (1 - Math.exp(-dt * 7)); fresh = false; }
    else if (run) { clock += dt; t += dt / SECONDS[Math.min(3, Math.floor(t))]!; if (t >= 4) t -= 4; }
    const moving = pose(dt), step = Math.min(3, Math.floor(t)); if (run || step !== told) { told = step; onTime?.(step, t - step); }
    return Boolean(time) || run || moving;
  });
  requestAnimationFrame(() => requestAnimationFrame(() => onReady?.()));
  return {
    play(on: boolean) { run = on; set.wake(); },
    /** Jumps to a step. When paused it shows the moment that explains the step best. */
    go(step: number) { t = step + (run ? 0 : MOMENT[step]!); set.wake(); },
    destroy() { file.dispose(); bin.forEach((x) => x.dispose()); set.destroy(); },
  };
}
export const MOMENT = [0.5, 0.75, 0.42, 0.84] as const;
