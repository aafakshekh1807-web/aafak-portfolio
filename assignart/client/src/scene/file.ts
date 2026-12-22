import * as THREE from 'three';
import { coverArt, diagramArt, edgeArt, graphArt, indexArt, inkArt, paperArt, ROWS, STEP, TOP } from './paper.ts';

export const W = 2.1, H = 2.97;
const CW = 2.2, CH = 3.07, R = 0.055;
export const CWH = CH;
export interface Finish { color: string; title: string; sub: string; thick: number; bound?: 'wire' | 'case' }
export const FINISHES: Record<string, Finish> = {
  'practical-file': { color: '#1a4fe0', title: 'Physics', sub: 'Practical file', thick: 0.24 },
  assignment: { color: '#2b2c30', title: 'Economics', sub: 'Assignment', thick: 0.1 },
  homework: { color: '#e9a100', title: 'Holiday homework', sub: 'Mathematics', thick: 0.07 },
  'project-file': { color: '#0e7c66', title: 'Water in Rajasthan', sub: 'Project file', thick: 0.3 },
  'project-report': { color: '#7a1f33', title: 'Project report', sub: 'Library management system', thick: 0.36, bound: 'case' },
  other: { color: '#5a6270', title: 'Something else', sub: 'Tell us what you need', thick: 0.16 },
};

function rounded(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y).lineTo(x + w - r, y).quadraticCurveTo(x + w, y, x + w, y + r).lineTo(x + w, y + h - r).quadraticCurveTo(x + w, y + h, x + w - r, y + h).lineTo(x + r, y + h).quadraticCurveTo(x, y + h, x, y + h - r).lineTo(x, y + r).quadraticCurveTo(x, y, x + r, y);
  return s;
}
/** A flat face whose picture runs edge to edge. */
function face(w: number, h: number, r: number): THREE.BufferGeometry {
  const g = new THREE.ShapeGeometry(rounded(w, h, r), 5), p = g.attributes.position!, uv = g.attributes.uv!;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  return g;
}
const slab = (w: number, h: number, d: number, r: number, bevel: number) => new THREE.ExtrudeGeometry(rounded(w - bevel * 2, h - bevel * 2, r), { depth: d - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 6 }).translate(0, 0, -(d - bevel * 2) / 2);

/** Fine grain, so covers catch light like coated board and not like plastic. */
function grain(): THREE.DataTexture {
  const n = 128, a = new Uint8Array(n * n * 4); let s = 7;
  for (let i = 0; i < n * n; i++) { s = (s * 16807) % 2147483647; const v = 110 + (s % 90); a.set([v, v, v, 255], i * 4); }
  const t = new THREE.DataTexture(a, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

/** A photo studio: a dark room with large soft lights. Metal and board are lit only by what they reflect. */
export function studioLight(gl: THREE.WebGLRenderer): THREE.Texture {
  const room = new THREE.Scene(), pm = new THREE.PMREMGenerator(gl);
  room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.MeshBasicMaterial({ color: '#46474d', side: THREE.BackSide })));
  // Each light fades towards its edges, so a flat cover shows a gradient the way it does under a softbox.
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!, g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, '#fff'); g.addColorStop(0.55, '#b4b4b4'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const glow = new THREE.CanvasTexture(c);
  const panel = (px: number, py: number, pz: number, w: number, h: number, power: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: glow, color: new THREE.Color(power, power, power), side: THREE.DoubleSide, blending: THREE.AdditiveBlending, transparent: true })); m.position.set(px, py, pz); m.lookAt(0, 0, 0); room.add(m); };
  panel(0, 13, 4, 20, 12, 9); panel(-13, 3, 6, 8, 18, 9); panel(13, 4, 3, 7, 18, 10); panel(5, 7, 13, 9, 8, 5); panel(-4, 2, -14, 16, 9, 5); panel(0, -12, 4, 18, 8, 1.6);
  const t = pm.fromScene(room, 0.02).texture; pm.dispose(); glow.dispose();
  return t;
}

export interface Pose { explode: number; write: number; focus: number; pen: number }
export type FileModel = ReturnType<typeof createFile>;

/** One finished student file. `full` adds the inner sheets and pen used in the homepage film. */
export function createFile(start: Finish, { full = false, res = 1024 }: { full?: boolean; res?: number } = {}) {
  const root = new THREE.Group(), bin: { dispose(): void }[] = [], keep = <T extends { dispose(): void }>(x: T) => (bin.push(x), x);
  const board = keep(new THREE.MeshPhysicalMaterial({ color: start.color, roughness: 0.46, bumpMap: keep(grain()), bumpScale: 0.6, clearcoat: 0.55, clearcoatRoughness: 0.3 }));
  const metal = keep(new THREE.MeshStandardMaterial({ color: '#d9dbe0', metalness: 1, roughness: 0.2 }));
  const paper = keep(new THREE.MeshStandardMaterial({ color: '#fbfbf9', roughness: 0.92 })), side = keep(new THREE.MeshStandardMaterial({ map: keep(edgeArt(true)), roughness: 0.95 })), end = keep(new THREE.MeshStandardMaterial({ map: keep(edgeArt(false)), roughness: 0.95 }));
  const add = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], shadow = true) => { const o = new THREE.Mesh(keep(g), m); o.castShadow = o.receiveShadow = shadow; parent.add(o); return o; };

  const coverGeo = slab(CW, CH, 0.04, R, 0.013);
  const front = new THREE.Group(), back = new THREE.Group(); root.add(front, back);
  add(front, coverGeo, board); add(back, coverGeo, board);
  const print = keep(new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.22, map: coverArt(start.title, start.sub, res), polygonOffset: true, polygonOffsetFactor: -2 }));
  const art = add(front, face(CW - 0.03, CH - 0.03, R), print, false); art.position.z = 0.0215; art.receiveShadow = true;

  const block = add(root, new THREE.BoxGeometry(W, H, 1), [side, side, end, end, paper, paper]);
  const spine = add(root, slab(1, CH, 0.034, 0.01, 0.008), board); spine.rotation.y = Math.PI / 2;

  // Twin-loop wire, the kind copy shops use.
  const loops = 23, wire = new THREE.InstancedMesh(keep(new THREE.TorusGeometry(1, 0.066, 10, 40)), metal, loops * 2), m4 = new THREE.Matrix4();
  wire.castShadow = true; root.add(wire);
  const holes = new THREE.InstancedMesh(keep(new THREE.CircleGeometry(0.026, 14)), keep(new THREE.MeshBasicMaterial({ color: '#0c0c0e' })), loops); front.add(holes);
  for (let i = 0; i < loops; i++) holes.setMatrixAt(i, m4.makeTranslation(-CW / 2 + 0.095, CH / 2 - 0.16 - (i * (CH - 0.32)) / (loops - 1), 0.0225));
  let finish = start;
  const setWire = (t: number) => {
    const r = t / 2 + 0.085, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
    for (let i = 0; i < loops; i++) for (const k of [0, 1]) wire.setMatrixAt(i * 2 + k, m4.compose(new THREE.Vector3(-CW / 2 + 0.095 - r * 0.62, CH / 2 - 0.16 - (i * (CH - 0.32)) / (loops - 1) + (k ? 0.017 : -0.017), 0), q, new THREE.Vector3(r * 0.72, r, 0.17)));
    wire.instanceMatrix.needsUpdate = true;
  };
  function setFinish(f: Finish) {
    finish = f; board.color.set(f.color); print.map?.dispose(); print.map = coverArt(f.title, f.sub, res);
    const wired = f.bound !== 'case'; wire.visible = holes.visible = wired; spine.visible = !wired;
    setWire(f.thick); setThick(f.thick);
  }
  function setThick(t: number) {
    finish = { ...finish, thick: t }; block.scale.z = t; block.position.x = finish.bound === 'case' ? 0.02 : 0.03;
    front.position.z = t / 2 + 0.02; back.position.z = -t / 2 - 0.02;
    spine.position.x = -CW / 2 + 0.017; spine.scale.z = 1; spine.scale.x = t + 0.07; if (finish.bound !== 'case') setWire(t);
  }

  // Inner sheets, front to back: index, written page, diagram, graph.
  const sheets: THREE.Group[] = [], sheetGeo = full ? keep(slab(W, H, 0.012, 0.02, 0.003)) : null, sheetFace = full ? keep(face(W, H, 0.02)) : null;
  const uWrite = { value: 0 }, uEnds = { value: new Float32Array(ROWS).fill(1) };
  let ends: number[] = [];
  const pen = new THREE.Group();
  if (full) {
    for (const map of [indexArt(res), paperArt(res), diagramArt(res), graphArt(res)]) {
      const g = new THREE.Group(); add(g, sheetGeo!, paper);
      const f = add(g, sheetFace!, keep(new THREE.MeshStandardMaterial({ map: keep(map), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 })), false); f.position.z = 0.0068; f.receiveShadow = true;
      root.add(g); sheets.push(g);
    }
    const ink = inkArt(Math.round(res * 1.5)); keep(ink.texture); ends = ink.ends; ink.ends.forEach((v, i) => { uEnds.value[i] = v; });
    const m = keep(new THREE.MeshStandardMaterial({ map: ink.texture, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -4 }));
    m.onBeforeCompile = (s) => {
      s.uniforms.uWrite = uWrite; s.uniforms.uEnds = uEnds;
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uWrite; uniform float uEnds[${ROWS}];`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          float row = floor((1.0 - vMapUv.y - ${TOP.toFixed(4)}) / ${STEP.toFixed(6)}), now = floor(uWrite);
          if (row > now) discard;
          if (row == now) { float end = 1.0; for (int i = 0; i < ${ROWS}; i++) if (float(i) == row) end = uEnds[i]; if (vMapUv.x > mix(0.18, end, fract(uWrite))) discard; }`);
    };
    const f = add(sheets[1]!, sheetFace!, m, false); f.position.z = 0.0072; f.receiveShadow = true;

    const v = (x: number, y: number) => new THREE.Vector2(x, y), cap = keep(new THREE.MeshPhysicalMaterial({ color: '#101114', roughness: 0.32, metalness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.2 }));
    add(pen, new THREE.LatheGeometry([v(0, 0), v(0.007, 0.004), v(0.012, 0.05), v(0.034, 0.2), v(0.036, 0.22)], 40), metal);
    add(pen, new THREE.LatheGeometry([v(0.036, 0.22), v(0.056, 0.3), v(0.062, 0.5), v(0.062, 1.72)], 48), cap);
    add(pen, new THREE.LatheGeometry([v(0.0625, 1.72), v(0.066, 1.725), v(0.066, 1.76), v(0.0625, 1.765)], 48), metal);
    add(pen, new THREE.LatheGeometry([v(0.062, 1.765), v(0.062, 2.35), v(0.054, 2.4), v(0, 2.405)], 48), cap);
    const clip = add(pen, slab(0.034, 0.5, 0.012, 0.015, 0.003), metal); clip.position.set(0, 2.06, 0.078);
    pen.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.62, 0.42, 0.66).normalize());
    sheets[1]!.add(pen);
  }
  setFinish(start);

  const GAP = 0.8;
  /** explode: 0 closed to 1 apart. focus: every other part leaves, so the written page is alone. write: how many rows are written. */
  function pose({ explode: e, write, focus, pen: p }: Pose) {
    const t = finish.thick, n = sheets.length, away = focus * focus * 6.4;
    front.position.set(0, away, t / 2 + 0.02 + e * GAP * 2.5); back.position.set(0, -away, -t / 2 - 0.02 - e * GAP * 2.5);
    block.position.y = -away; block.position.z = -e * GAP * 1.75 - 0.03 * (n ? 1 : 0) * (1 - e); block.scale.z = t - (n ? 0.06 : 0) * (1 - e);
    sheets.forEach((s, i) => { s.position.set(0.03, i === 1 ? 0 : i < 1 ? away : -away, (t / 2 - 0.008 - i * 0.013) + e * GAP * (1.5 - i) * 0.98); s.visible = i === 1 || focus < 0.98; });
    front.visible = back.visible = block.visible = focus < 0.98;
    wire.position.x = -e * 0.55; wire.position.y = -away; wire.visible = finish.bound !== 'case' && focus < 0.98;
    uWrite.value = write;
    if (n) {
      const row = Math.floor(write), fr = write - row, end = ends[row] ?? 0.18, lift = Math.sin(Math.min(1, fr * 1.02) * Math.PI) ** 0.2;
      pen.visible = p > 0.01;
      pen.position.set((0.18 + (end - 0.18) * fr - 0.5) * W, (0.5 - (TOP + STEP * (row + 0.72) + Math.sin(fr * 90) * 0.004)) * H, 0.012 + (1 - lift) * 0.05 + (1 - p) * 2.4);
    }
  }
  return { root, pose, setFinish, setThick, front, back, sheets, wire, dispose: () => { bin.forEach((x) => x.dispose()); print.map?.dispose(); wire.dispose(); holes.dispose(); } };
}
