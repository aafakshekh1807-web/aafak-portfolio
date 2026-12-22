import * as THREE from 'three';

/** Everything printed or written on the file: covers, index, the written page, a ray diagram and a graph. Drawn on canvas, so there are no image downloads. */
const A4 = 1.414, INK = '#16307f', PRINT = '#1d1d1f';
type Ctx = CanvasRenderingContext2D;
const sans = (size: number, weight = 600) => `${weight} ${size}px "Inter Variable", system-ui, sans-serif`;
const hand = (size: number) => `400 ${size}px Kalam, cursive`;

export const loadFonts = () => Promise.all([document.fonts.load(sans(40)), document.fonts.load(hand(40))]).catch(() => {});

function canvas(w: number, draw: (c: Ctx, w: number, h: number) => void, h = Math.round(w * A4)): THREE.CanvasTexture {
  const el = document.createElement('canvas'); el.width = w; el.height = h;
  draw(el.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const sheet = (c: Ctx, w: number, h: number) => { c.fillStyle = '#fdfdfb'; c.fillRect(0, 0, w, h); };
const line = (c: Ctx, x1: number, y1: number, x2: number, y2: number) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
function ruled(c: Ctx, w: number, h: number, from: number, step: number) {
  sheet(c, w, h); c.strokeStyle = '#c6d5ee'; c.lineWidth = w / 700;
  for (let y = from; y < h * 0.96; y += step) line(c, 0, y, w, y);
  c.strokeStyle = '#efaab4'; line(c, w * 0.15, 0, w * 0.15, h);
}

/** Text printed on the cover, white on a clear ground so the cover's own colour shows through. */
export const coverArt = (title: string, sub: string, w: number) => canvas(w, (c, W, H) => {
  c.fillStyle = '#fff';
  // Short words share a line: "Water in / Rajasthan".
  const words = title.split(' ').reduce<string[]>((a, x) => { const last = a.at(-1); if (last && `${last} ${x}`.length <= 9) a[a.length - 1] = `${last} ${x}`; else a.push(x); return a; }, []), size = Math.min(W * 0.155, (W * 0.72) / Math.max(...words.map((x) => x.length)) / 0.56);
  c.font = sans(size, 600); c.letterSpacing = `${-size * 0.04}px`;
  words.forEach((x, i) => c.fillText(x, W * 0.15, H * 0.14 + size * (i + 0.6) * 1.04));
  c.letterSpacing = '0px'; c.font = sans(W * 0.034, 500); c.globalAlpha = 0.82; c.fillText(sub, W * 0.153, H * 0.93);
});

export const indexArt = (w: number) => canvas(w, (c, W, H) => {
  sheet(c, W, H); c.fillStyle = PRINT; c.font = sans(W * 0.085, 700); c.letterSpacing = `${-W * 0.003}px`; c.fillText('Index', W * 0.13, H * 0.115); c.letterSpacing = '0px';
  const rows = ['Refraction through a prism', 'Focal length of a convex lens', 'Resistance of a wire', 'Meter bridge', 'Potentiometer', 'Moving coil galvanometer', 'Sonometer and frequency', 'Junction diode curve', 'Zener diode curve', 'Refractive index of water'];
  c.font = sans(W * 0.026, 500); c.fillStyle = '#6e6e73'; c.fillText('Experiment', W * 0.21, H * 0.168); c.fillText('Page', W * 0.85, H * 0.168);
  c.strokeStyle = '#d2d2d7'; c.lineWidth = W / 600;
  rows.forEach((r, i) => { const y = H * (0.222 + i * 0.071); line(c, W * 0.13, y - H * 0.042, W * 0.92, y - H * 0.042); c.fillStyle = INK; c.font = hand(W * 0.043); c.fillText(String(i + 1), W * 0.14, y); c.fillText(r, W * 0.21, y); c.fillText(String(i * 4 + 1), W * 0.86, y); });
});

/** The written page is two layers: ruled paper, and ink that appears line by line. */
const TEXT = ['', 'Experiment 1', 'Aim: To find the angle of minimum deviation', 'for a glass prism.', 'Apparatus: Drawing board, white paper, prism,', 'pins, protractor and scale.', 'Theory: A ray bends towards the base when it', 'passes through a prism. As the angle of', 'incidence increases, the angle of deviation', 'first falls, reaches a minimum and then rises.', 'Procedure:', '1. Fix the paper on the board and draw the', '    outline of the prism.', '2. Draw a normal and mark the incident ray.', '3. Fix two pins on the ray and look for their', '    images from the other face.', '4. Fix two more pins in line with the images.', '5. Join the points and measure the deviation.', '6. Repeat for angles from 35° to 60°.'];
export const ROWS = 21, TOP = 0.055, STEP = (0.965 - TOP) / ROWS;
export const paperArt = (w: number) => canvas(w, (c, W, H) => ruled(c, W, H, H * (TOP + STEP), H * STEP));
export function inkArt(w: number) {
  const ends: number[] = [];
  const texture = canvas(w, (c, W, H) => {
    c.fillStyle = INK;
    TEXT.forEach((t, i) => { const head = i === 1; c.font = hand(H * STEP * (head ? 0.82 : 0.66)); const x = head ? 0.36 : 0.18; c.fillText(t, W * x, H * (TOP + STEP * (i + 1)) - H * STEP * 0.16); ends.push(x + c.measureText(t).width / W); });
  });
  return { texture, ends };
}

const label = (c: Ctx, t: string, x: number, y: number, size: number) => { c.font = hand(size); c.fillText(t, x, y); };
export const diagramArt = (w: number) => canvas(w, (c, W, H) => {
  sheet(c, W, H); c.fillStyle = INK; label(c, 'Ray diagram', W * 0.36, H * 0.13, W * 0.062);
  const A = [0.53, 0.26], B = [0.27, 0.6], D = [0.79, 0.6], P = (p: number[]) => [p[0]! * W, p[1]! * H] as const;
  c.lineJoin = 'round'; c.lineCap = 'round'; c.lineWidth = W / 190; c.strokeStyle = PRINT;
  c.beginPath(); c.moveTo(...P(A)); c.lineTo(...P(B)); c.lineTo(...P(D)); c.closePath(); c.fillStyle = '#e8f0ff'; c.fill(); c.stroke();
  const Q = [0.4, 0.43], R = [0.664, 0.435], S = [0.17, 0.53], T = [0.9, 0.55];
  c.strokeStyle = '#d2432f'; c.lineWidth = W / 170; c.beginPath(); c.moveTo(...P(S)); c.lineTo(...P(Q)); c.lineTo(...P(R)); c.lineTo(...P(T)); c.stroke();
  c.strokeStyle = '#6e6e73'; c.lineWidth = W / 380; c.setLineDash([W / 70, W / 80]);
  line(c, W * 0.28, H * 0.375, W * 0.5, H * 0.478); line(c, W * 0.78, H * 0.38, W * 0.565, H * 0.485); line(c, Q[0]! * W, Q[1]! * H, W * 0.68, H * 0.31); c.setLineDash([]);
  c.fillStyle = INK; const s = W * 0.042;
  label(c, 'A', W * 0.515, H * 0.248, s); label(c, 'B', W * 0.225, H * 0.615, s); label(c, 'C', W * 0.805, H * 0.615, s); label(c, 'Incident ray', W * 0.075, H * 0.475, s * 0.92); label(c, 'Emergent ray', W * 0.7, H * 0.505 - H * 0.035, s * 0.92); label(c, 'Normal', W * 0.17, H * 0.37, s * 0.92);
  label(c, 'Refraction of light through a prism', W * 0.2, H * 0.72, W * 0.048);
  c.strokeStyle = '#c6d5ee'; c.lineWidth = W / 700; for (let i = 0; i < 4; i++) line(c, W * 0.13, H * (0.8 + i * 0.045), W * 0.92, H * (0.8 + i * 0.045));
});

export const graphArt = (w: number) => canvas(w, (c, W, H) => {
  sheet(c, W, H); const m = W * 0.02;
  for (let i = 0; i * m < H; i++) { c.strokeStyle = i % 5 ? '#d9ecdf' : '#a5d0b4'; c.lineWidth = W / (i % 5 ? 1100 : 600); line(c, 0, i * m, W, i * m); if (i * m <= W) line(c, i * m, 0, i * m, H); }
  const X = (v: number) => W * (0.2 + ((v - 30) / 35) * 0.68), Y = (v: number) => H * (0.78 - ((v - 36) / 5.6) * 0.5);
  c.strokeStyle = PRINT; c.lineWidth = W / 210; line(c, W * 0.2, H * 0.2, W * 0.2, H * 0.78); line(c, W * 0.2, H * 0.78, W * 0.92, H * 0.78);
  const pts = [[35, 41], [40, 38.5], [45, 37.4], [50, 37.2], [55, 37.7], [60, 38.9]] as const;
  c.strokeStyle = '#1f5eff'; c.lineWidth = W / 130; c.lineCap = 'round'; c.beginPath(); c.moveTo(X(35), Y(41)); c.bezierCurveTo(X(39), Y(38.4), X(44), Y(37.2), X(50), Y(37.2)); c.bezierCurveTo(X(54), Y(37.2), X(57), Y(37.9), X(60), Y(38.9)); c.stroke();
  c.fillStyle = '#d2432f'; for (const [a, b] of pts) { c.beginPath(); c.arc(X(a), Y(b), W * 0.011, 0, 7); c.fill(); }
  c.fillStyle = INK; label(c, 'Incidence and deviation', W * 0.25, H * 0.125, W * 0.058); label(c, 'Angle of incidence', W * 0.4, H * 0.86, W * 0.045);
  c.save(); c.translate(W * 0.115, H * 0.6); c.rotate(-Math.PI / 2); label(c, 'Angle of deviation', 0, 0, W * 0.045); c.restore();
  c.font = hand(W * 0.032); for (const [a] of pts) c.fillText(`${a}°`, X(a) - W * 0.02, H * 0.81);
});

/** The stacked edges of a block of paper. */
export const edgeArt = (turned: boolean) => canvas(turned ? 64 : 8, (c, W, H) => { const n = turned ? W : H; for (let i = 0; i < n; i++) { const v = 214 + ((i * 7919) % 41); c.fillStyle = `rgb(${v},${v},${v - 4})`; if (turned) c.fillRect(i, 0, 1, H); else c.fillRect(0, i, W, 1); } }, turned ? 8 : 64);
