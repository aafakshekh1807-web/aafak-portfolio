import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Stationery parts. Every object is merged into one geometry with vertex colours, so a whole building
 * is a single draw call and the entire city shares one material.
 */
export const C = {
  white: '#ffffff', page: '#fdfbf4', ink: '#0b1b4d',
  blue: '#1f5eff', sky: '#5aa2ff', pale: '#a9d0ff', indigo: '#2f49d1', cobalt: '#3d7bff', teal: '#3cc0dc',
  marigold: '#ffb21a', pink: '#ff4d7e', green: '#1cc98a', sand: '#f0a868', clay: '#d9774a', brick: '#b9553a',
  wood: '#f1c795', pencil: '#ffc21f', graphite: '#2a2d3d', steel: '#c3cbdc', rubber: '#ff9fb6',
} as const;

type Geo = THREE.BufferGeometry;
type V3 = [number, number, number];
const linear = new THREE.Color();

export function paint(geo: Geo, color: string): Geo {
  const g = geo.index ? geo.toNonIndexed() : geo;
  linear.set(color);
  const n = g.attributes.position!.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([linear.r, linear.g, linear.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
}
export function place(geo: Geo, pos: V3 = [0, 0, 0], rot: V3 = [0, 0, 0]): Geo {
  return geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)).setPosition(...pos));
}
export const merge = (parts: Geo[]): Geo => mergeGeometries(parts, false)!;
export const box = (w: number, h: number, d: number, color: string, r = 0.04) => paint(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2)), color);
export const cyl = (rt: number, rb: number, h: number, seg: number, color: string) => paint(new THREE.CylinderGeometry(rt, rb, h, seg), color);

/** A closed book lying flat, spine towards the viewer (+z). Origin at the centre of its underside. */
export function book(w: number, h: number, d: number, cover: string, accent?: string): Geo {
  const t = Math.min(0.07, h * 0.2);
  const parts = [
    place(box(w - 0.1, h - t * 1.6, d - 0.1, C.page, 0.02), [0, h / 2, -0.03]),
    place(box(w, t, d, cover), [0, h - t / 2, 0]), place(box(w, t, d, cover), [0, t / 2, 0]),
    place(box(w, h, t * 1.3, cover), [0, h / 2, d / 2 - t * 0.6]),
  ];
  if (accent) for (const x of [-w * 0.36, w * 0.36]) parts.push(place(box(0.07, h * 0.96, 0.03, accent, 0.01), [x, h / 2, d / 2 + 0.03]));
  return merge(parts);
}

/** Arched opening, like the doors and jharokhas of old Jodhpur. */
export function arch(w: number, h: number, color: string, depth = 0.05): Geo {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, Math.PI, 0, true); s.lineTo(w / 2, 0); s.closePath();
  return paint(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 10 }), color);
}

export function pencil(h: number, r: number, color: string = C.pencil): Geo {
  const tip = r * 3.1;
  return merge([
    place(cyl(r * 0.98, r * 0.98, h * 0.07, 20, C.rubber), [0, h * 0.035, 0]),
    place(cyl(r * 1.05, r * 1.05, h * 0.06, 20, C.steel), [0, h * 0.09, 0]),
    place(cyl(r, r, h * 0.88 - tip, 6, color), [0, h * 0.12 + (h * 0.88 - tip) / 2, 0]),
    place(cyl(r * 0.28, r, tip * 0.72, 6, C.wood), [0, h - tip + tip * 0.36, 0]),
    place(cyl(0.004, r * 0.28, tip * 0.28, 6, C.graphite), [0, h - tip * 0.14, 0]),
  ]);
}

export interface HouseSpec { floors: [number, number, number, string][]; twist?: number; roof?: 'flat' | 'pencils' | 'eraser'; accent?: string }
/** A Blue City house: stacked books with arched doors and windows cut into the spines. */
export function house({ floors, twist = 0.08, roof = 'flat', accent = C.white }: HouseSpec): Geo {
  const parts: Geo[] = [];
  let y = 0;
  floors.forEach(([w, h, d, color], i) => {
    const turn = i === 0 ? 0 : (i % 2 ? twist : -twist);
    const floor = [book(w, h, d, color)];
    const z = d / 2 + 0.02;
    if (i === 0) {
      floor.push(place(arch(0.34, h * 0.74, C.white), [0, 0.03, z - 0.02]), place(arch(0.24, h * 0.64, C.ink), [0, 0.03, z + 0.005]));
    }
    const n = Math.max(1, Math.floor(w / 0.62));
    for (let k = 0; k < n; k++) {
      const x = n === 1 ? 0 : -w / 2 + (w / n) * (k + 0.5);
      if (i === 0 && Math.abs(x) < 0.32) continue;
      floor.push(place(arch(0.24, h * 0.52, accent), [x, h * 0.24, z - 0.02]), place(arch(0.15, h * 0.4, k % 2 ? C.marigold : C.ink), [x, h * 0.27, z + 0.005]));
    }
    parts.push(place(merge(floor), [0, y, 0], [0, turn, 0]));
    y += h;
  });
  const [w, , d] = floors.at(-1)!;
  if (roof === 'pencils') parts.push(place(pencil(0.9, 0.07, C.pink), [-w * 0.32, y, 0]), place(pencil(0.7, 0.07, C.marigold), [-w * 0.12, y, -d * 0.2]));
  if (roof === 'eraser') parts.push(place(eraser(0.7), [w * 0.12, y + 0.13, 0], [0, 0.5, 0]));
  return merge(parts);
}

export function eraser(s = 1): Geo {
  return merge([place(box(s * 0.62, s * 0.36, s * 0.46, C.blue, 0.05), [-s * 0.19, 0, 0]), place(box(s * 0.36, s * 0.33, s * 0.43, C.white, 0.07), [s * 0.28, 0, 0]), place(box(s * 0.07, s * 0.365, s * 0.465, C.marigold, 0.01), [s * 0.06, 0, 0])]);
}
export function sharpener(s = 1): Geo {
  return merge([place(box(s * 0.7, s * 0.4, s * 0.5, C.pink, 0.05), [0, s * 0.2, 0]), place(box(s * 0.52, s * 0.04, s * 0.32, C.steel, 0.01), [0, s * 0.42, 0], [0.12, 0, 0]), place(cyl(s * 0.05, s * 0.05, s * 0.05, 12, C.graphite), [0, s * 0.45, 0])]);
}

/** Mehrangarh in stationery: book-stack hill, eraser battlements, pencil towers. */
export function fort(): Geo {
  const parts: Geo[] = [
    book(7.4, 0.62, 5.2, C.brick, C.marigold),
    place(book(6.4, 0.58, 4.5, C.clay, C.white), [0.2, 0.62, -0.1], [0, 0.07, 0]),
    place(book(5.5, 0.55, 3.8, C.sand, C.brick), [-0.05, 1.2, -0.15], [0, -0.05, 0]),
  ];
  const y = 1.75;
  const wall = (w: number, h: number, d: number, x: number, z: number, color: string) => {
    parts.push(place(box(w, h, d, color, 0.06), [x, y + h / 2, z]));
    const n = Math.round(w / 0.3);
    for (let i = 0; i < n; i++) parts.push(place(box(0.17, 0.18, d * 0.5 + 0.02, C.white, 0.03), [x - w / 2 + (w / n) * (i + 0.5), y + h + 0.06, z + d * 0.2]));
    const k = Math.max(1, Math.floor(w / 0.55));
    for (let i = 0; i < k; i++) parts.push(place(arch(0.2, 0.42, C.brick), [x - w / 2 + (w / k) * (i + 0.5), y + h * 0.42, z + d / 2 - 0.02]));
  };
  wall(4.6, 1.05, 1.5, 0, 0.5, C.sand);
  wall(2.2, 1.85, 1.3, -0.75, -0.25, '#f6bd84');
  wall(1.5, 2.45, 1.1, 1.05, -0.45, C.sand);
  parts.push(place(arch(0.72, 1.0, C.white, 0.08), [0, y - 0.02, 1.24]), place(arch(0.52, 0.86, C.ink, 0.08), [0, y - 0.02, 1.27]));
  for (const [x, z, h, c] of [[-2.45, 0.7, 2.9, C.pencil], [2.45, 0.7, 2.7, C.pencil], [-1.75, -0.7, 3.7, C.pink], [2.05, -0.8, 4.0, C.pencil], [0.15, -0.9, 3.3, C.blue]] as const) parts.push(place(pencil(h, 0.24, c), [x, y - 0.1, z]));
  return merge(parts);
}

/** Ghanta Ghar, Jodhpur's clock tower. The hands are separate meshes so they can show the real time. */
export const CLOCK = { y: 3.02, z: 0.56 };
export function clockTower(): Geo {
  const parts = [
    book(1.75, 0.42, 1.75, C.indigo, C.marigold), place(book(1.45, 0.36, 1.45, C.marigold, C.white), [0, 0.42, 0], [0, 0.12, 0]),
    place(box(1.0, 1.5, 1.0, C.pink, 0.07), [0, 1.53, 0]), place(box(1.16, 0.12, 1.16, C.white, 0.03), [0, 2.32, 0]),
    place(box(1.06, 1.24, 1.06, '#ff7fa1', 0.07), [0, 3.0, 0]), place(box(1.24, 0.12, 1.24, C.white, 0.03), [0, 3.66, 0]),
    place(cyl(0.3, 0.52, 0.3, 8, C.marigold), [0, 3.86, 0]), place(pencil(1.05, 0.2, C.marigold), [0, 3.95, 0]),
    place(arch(0.46, 0.9, C.white), [0, 0.98, 0.48]), place(arch(0.32, 0.76, C.ink), [0, 0.98, 0.5]),
    place(cyl(0.47, 0.47, 0.06, 40, C.marigold), [0, CLOCK.y, 0.53], [Math.PI / 2, 0, 0]), place(cyl(0.41, 0.41, 0.08, 40, C.white), [0, CLOCK.y, 0.54], [Math.PI / 2, 0, 0]),
  ];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    parts.push(place(box(0.03, i % 3 ? 0.05 : 0.1, 0.02, C.ink, 0.005), [Math.sin(a) * 0.34, CLOCK.y + Math.cos(a) * 0.34, 0.585], [0, 0, -a]));
  }
  return merge(parts);
}

/** Crumpled paper, used as clouds. */
export function paperCloud(seed: number): Geo {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const blobs = [[0, 0, 0, 0.75], [0.8, -0.12, 0.1, 0.52], [-0.78, -0.1, 0.05, 0.56], [0.3, 0.32, -0.1, 0.5]].map(([x, y, z, r]) => {
    const g = new THREE.IcosahedronGeometry(r, 3), p = g.attributes.position!, seen = new Map<string, number>();
    for (let i = 0; i < p.count; i++) {
      const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join();
      const k = seen.get(key) ?? 0.86 + rnd() * 0.28;
      seen.set(key, k);
      p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.82, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    return place(paint(g, C.white), [x!, y!, z!]);
  });
  return merge(blobs);
}

const tri = (pts: V3[][], color: string): Geo => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(2), 3));
  g.computeVertexNormals();
  return paint(g, color);
};
/** Paper plane, nose towards +z. */
export function paperPlane(): Geo {
  const n: V3 = [0, 0, 1.1], l: V3 = [-0.62, 0.16, -0.7], r: V3 = [0.62, 0.16, -0.7], ml: V3 = [-0.09, 0.1, -0.7], mr: V3 = [0.09, 0.1, -0.7], k: V3 = [0, -0.26, -0.62];
  return merge([tri([[n, l, ml], [n, mr, r]], C.white), tri([[n, ml, k], [n, k, mr]], C.pale)]);
}
export function kite(a: string, b: string): Geo {
  const t: V3 = [0, 0.75, 0], l: V3 = [-0.55, 0.1, 0.05], r: V3 = [0.55, 0.1, 0.05], d: V3 = [0, -0.65, 0], c: V3 = [0, 0.1, 0.14];
  return merge([tri([[t, l, c], [d, r, c]].map((x) => [...x] as V3[]), a), tri([[t, c, r], [d, c, l]].map((x) => [...x] as V3[]), b), place(tri([[[0, 0, 0], [-0.16, -0.3, 0], [0.16, -0.3, 0]]], a), [0, -0.62, 0])]);
}

/** Ruled notebook page for the ground, drawn once on a small canvas and repeated. */
export function ruledTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128);
  x.fillStyle = '#bcd9ff'; x.fillRect(0, 60, 128, 5);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
export function rulerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 128; c.height = 1024;
  const x = c.getContext('2d')!;
  x.fillStyle = '#ffd45c'; x.fillRect(0, 0, 128, 1024); x.fillStyle = '#7a4a00';
  for (let i = 0; i < 80; i++) x.fillRect(0, i * 12.8, i % 10 === 0 ? 52 : i % 5 === 0 ? 38 : 24, 2.4);
  x.font = '700 26px sans-serif';
  for (let i = 1; i < 8; i++) { x.save(); x.translate(72, i * 128); x.rotate(-Math.PI / 2); x.fillText(String(i), -7, 10); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
