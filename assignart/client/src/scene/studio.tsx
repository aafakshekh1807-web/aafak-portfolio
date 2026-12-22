/** Development only. Renders the still images in public/img (see scripts/render-stills.mjs). Not part of the build. */
import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import City from './City.tsx';
import { book, box, C, clockTower, eraser, fort, house, kite, merge, paperPlane, pencil, place, sharpener } from './kit.ts';

const q = new URLSearchParams(location.search), what = q.get('o') ?? 'city';
const objects: Record<string, () => { geo: THREE.BufferGeometry; h: number; y: number; dist: number }> = {
  files: () => ({ h: 0.5, y: 1.35, dist: 7.4, geo: merge([
    book(3.0, 0.55, 2.2, C.blue, C.marigold), place(book(2.7, 0.5, 2.0, C.marigold, C.white), [0.1, 0.55, 0], [0, 0.18, 0]), place(book(2.4, 0.42, 1.9, C.green, C.white), [-0.05, 1.05, 0], [0, -0.14, 0]),
    place(merge([box(1.7, 0.05, 1.3, C.white, 0.02), ...[0, 1, 2, 3].map((i) => place(box(1.2, 0.02, 0.05, C.sky, 0.005), [0, 0.03, -0.36 + i * 0.22]))]), [0.1, 1.53, 0.1], [0, 0.4, 0]),
    place(pencil(2.0, 0.1), [0.8, 1.66, 0.75], [0.1, 0.5, Math.PI / 2.05]), place(eraser(0.7), [-1.0, 1.62, 0.35], [0, 0.7, 0]), place(sharpener(0.62), [2.1, 0, 0.9], [0, -0.5, 0]), place(pencil(2.6, 0.11, C.pink), [-1.95, 0, 0.7], [0, 0, 0.12]),
  ]) }),
  school: () => ({ h: 0.4, y: 1.5, dist: 8.6, geo: merge([house({ floors: [[2.3, 0.95, 1.7, C.blue], [1.9, 0.75, 1.5, C.pale], [1.5, 0.6, 1.2, C.cobalt]], roof: 'pencils' }), place(house({ floors: [[1.6, 0.8, 1.3, C.teal], [1.3, 0.6, 1.1, C.indigo]], roof: 'eraser' }), [2.1, 0, 0.5], [0, -0.2, 0]), place(house({ floors: [[1.4, 0.75, 1.2, C.marigold], [1.1, 0.55, 1, C.pink]], accent: C.white }), [-2, 0, 0.6], [0, 0.25, 0])]) }),
  college: () => ({ h: 0.3, y: 2.5, dist: 13.5, geo: fort() }),
  clock: () => ({ h: 0.3, y: 2.4, dist: 11, geo: merge([clockTower(), place(box(0.05, 0.22, 0.02, C.ink, 0.005), [0.07, 3.07, 0.62], [0, 0, -1.0]), place(box(0.035, 0.32, 0.02, C.pink, 0.005), [0, 3.17, 0.63])]) }),
  plane: () => ({ h: 0.75, y: 0, dist: 5.6, geo: merge([place(paperPlane(), [0.1, 0, 0.2], [0.1, 0.75, 0.3]), place(kite(C.marigold, C.pink).scale(0.62, 0.62, 0.62), [-1.0, 0.35, -0.9], [-0.5, -0.45, 0.35])]) }),
};

function Obj() {
  const o = useMemo(() => objects[what]!(), []);
  const { camera } = useThree();
  useEffect(() => { camera.position.set(-o.dist * 0.42, o.y + o.dist * o.h, o.dist * 0.86); camera.lookAt(0, o.y, 0); }, [camera, o]);
  return <><hemisphereLight args={['#e6f1ff', '#ffe9d1', what === 'plane' ? 2.5 : 1.6]} /><directionalLight position={[-5, 9, 7]} intensity={what === 'plane' ? 1.5 : 2.1} castShadow={what !== 'plane'} shadow-mapSize={[2048, 2048]} shadow-normalBias={0.03} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={7} shadow-camera-bottom={-6} />
    <mesh geometry={o.geo} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.6} side={THREE.DoubleSide} /></mesh>
    {what !== 'plane' && <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[40, 40]} /><shadowMaterial opacity={0.2} color="#0b1b4d" /></mesh>}</>;
}
createRoot(document.getElementById('root')!).render(what === 'city' ? <City still progress={{ current: Number(q.get('p') ?? 0) }} /> : <Canvas flat shadows gl={{ alpha: true, antialias: true }} dpr={1} camera={{ fov: 30 }}><Obj /></Canvas>);
