import { Canvas, useFrame, useThree } from '@react-three/fiber';
import gsap from 'gsap';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import * as THREE from 'three';
import { C, CLOCK, clockTower, eraser, fort, house, kite, paperCloud, paperPlane, pencil, place, ruledTexture, rulerTexture, sharpener, type HouseSpec } from './kit.ts';

type V3 = [number, number, number];
interface Item { geo: THREE.BufferGeometry; pos: V3; rot?: number; scale?: number }

const HOUSES: (HouseSpec & { pos: V3; rot?: number; scale?: number })[] = [
  { pos: [-6.4, 0, 2.6], rot: 0.25, floors: [[2.3, 0.95, 1.7, C.blue], [1.9, 0.75, 1.5, C.pale], [1.5, 0.6, 1.2, C.cobalt]], roof: 'pencils' },
  { pos: [-3.9, 0, 3.9], rot: 0.12, floors: [[1.8, 0.85, 1.4, C.sky], [1.5, 0.65, 1.2, C.indigo]], roof: 'eraser' },
  { pos: [-8.8, 0, 0.6], rot: 0.35, floors: [[2.2, 1.0, 1.7, C.indigo], [2.0, 0.8, 1.5, C.sky], [1.6, 0.7, 1.3, C.blue], [1.2, 0.5, 1.0, C.pale]] },
  { pos: [-5.0, 0, 0.1], rot: 0.1, floors: [[2.0, 0.9, 1.6, C.pale], [1.7, 0.8, 1.4, C.blue], [1.3, 0.6, 1.1, C.teal]], roof: 'pencils' },
  { pos: [-2.4, 0, 1.4], rot: 0.05, floors: [[1.9, 0.9, 1.5, C.cobalt], [1.6, 0.7, 1.3, C.sky]] },
  { pos: [0.0, 0, 3.4], rot: -0.05, floors: [[1.7, 0.8, 1.4, C.blue], [1.35, 0.6, 1.1, C.pale]], roof: 'pencils' },
  { pos: [2.1, 0, 4.6], rot: -0.12, floors: [[1.9, 0.85, 1.5, C.indigo], [1.6, 0.65, 1.3, C.cobalt]], roof: 'eraser' },
  { pos: [7.7, 0, 3.4], rot: -0.3, floors: [[2.1, 0.95, 1.6, C.sky], [1.8, 0.75, 1.4, C.blue], [1.4, 0.55, 1.1, C.pale]] },
  { pos: [9.8, 0, 1.2], rot: -0.4, floors: [[2.2, 1.0, 1.7, C.blue], [1.9, 0.8, 1.5, C.cobalt], [1.5, 0.6, 1.2, C.indigo]], roof: 'pencils' },
  { pos: [-11.2, 0, -2.4], rot: 0.4, floors: [[2.4, 1.0, 1.8, C.sky], [2.0, 0.9, 1.6, C.pale]] },
  { pos: [-7.6, 0, -2.6], rot: 0.2, floors: [[2.2, 1.0, 1.7, C.cobalt], [1.9, 0.9, 1.5, C.indigo], [1.5, 0.7, 1.2, C.sky]] },
  { pos: [-3.2, 0, -2.0], rot: 0.1, floors: [[2.1, 1.0, 1.7, C.blue], [1.7, 0.8, 1.4, C.sky], [1.3, 0.6, 1.1, C.white]], accent: C.pale },
  { pos: [11.8, 0, -2.2], rot: -0.3, floors: [[2.4, 1.0, 1.8, C.pale], [2.1, 0.9, 1.6, C.blue], [1.7, 0.7, 1.3, C.sky]] },
  { pos: [-13.6, 0, 1.4], rot: 0.5, floors: [[2.3, 1.0, 1.7, C.blue], [1.9, 0.8, 1.4, C.teal]] },
];

function buildCity(): Item[] {
  return [
    { geo: fort(), pos: [4.6, 0, -2.4], rot: -0.12, scale: 1.12 },
    { geo: clockTower(), pos: [4.9, 0, 3.7], rot: -0.16, scale: 0.98 },
    ...HOUSES.map(({ pos, rot, scale, ...spec }) => ({ geo: house(spec), pos, rot, scale })),
    { geo: sharpener(1.1), pos: [-1.7, 0, 5.7], rot: 0.5 },
    { geo: place(eraser(1.2), [0, 0.22, 0]), pos: [6.9, 0, 5.6], rot: -0.6 },
    { geo: place(pencil(3.6, 0.14, C.green), [0, 0.14, 0], [0, 0, Math.PI / 2]), pos: [-4.4, 0, 6.2], rot: 0.35 },
  ];
}

export interface CityProps { progress: RefObject<number>; onReady?: () => void; still?: boolean }

const DAY = { fog: new THREE.Color('#cfe5ff'), sun: new THREE.Color('#fff3dd'), sky: new THREE.Color('#dcebff') };
const DUSK = { fog: new THREE.Color('#ffd0a8'), sun: new THREE.Color('#ff9d5c'), sky: new THREE.Color('#ffd9ec') };

function World({ progress, onReady, still = false }: CityProps) {
  const { gl, camera, size, scene } = useThree();
  const items = useMemo(buildCity, []);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 }), []);
  const paper = useMemo(() => new THREE.MeshStandardMaterial({ emissive: '#ffffff', emissiveIntensity: 0.3, vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, flatShading: true }), []);
  const extras = useMemo(() => ({
    ground: ruledTexture(), ruler: rulerTexture(), clouds: [paperCloud(7), paperCloud(23), paperCloud(91)], plane: paperPlane(),
    kites: [kite(C.pink, C.marigold), kite(C.green, C.white), kite(C.blue, C.marigold)],
  }), []);
  useEffect(() => {
    extras.ground.repeat.set(1, 130);
    return () => { items.forEach((i) => i.geo.dispose()); [...extras.clouds, ...extras.kites, extras.plane].forEach((g) => g.dispose()); extras.ground.dispose(); extras.ruler.dispose(); material.dispose(); paper.dispose(); };
  }, [items, extras, material, paper]);

  const city = useRef<THREE.Group>(null), clouds = useRef<THREE.Group>(null), kites = useRef<THREE.Group>(null), plane = useRef<THREE.Mesh>(null);
  const hour = useRef<THREE.Mesh>(null), minute = useRef<THREE.Mesh>(null), sun = useRef<THREE.DirectionalLight>(null), hemi = useRef<THREE.HemisphereLight>(null);
  const pointer = useRef({ x: 0, y: 0 }), look = useRef(new THREE.Vector3(1, 2, 0));
  const flight = useMemo(() => new THREE.CatmullRomCurve3([[-15, 5, 2], [-7, 6.4, 5], [0, 4.6, 7], [7, 5.4, 5.5], [11, 7.8, -1], [4, 9.6, -6], [-6, 8.2, -5]].map((p) => new THREE.Vector3(...(p as V3))), true), []);
  const narrow = size.width / size.height < 0.85;

  /** Shadows are redrawn only while something that casts one is moving. */
  const shadowUntil = useRef(0);
  const redrawShadows = (seconds: number) => { shadowUntil.current = Math.max(shadowUntil.current, performance.now() + seconds * 1000); };

  useLayoutEffect(() => {
    gl.shadowMap.autoUpdate = false;
    scene.fog = new THREE.Fog(DAY.fog.clone(), 20, 50);
    const parts = city.current!.children;
    if (still) { gl.shadowMap.needsUpdate = true; onReady?.(); return; }
    // The city is put together from left to right, front to back.
    const tl = gsap.timeline({ onStart: onReady });
    parts.forEach((o, i) => {
      const delay = i === 0 ? 0 : i === 1 ? 0.55 : 0.2 + (o.position.x + 14) * 0.035;
      const y = o.position.y, s = o.scale.x;
      o.position.y = y + 7; o.scale.setScalar(0.001);
      tl.to(o.scale, { x: s, y: s, z: s, duration: 0.35, ease: 'power2.out' }, delay).to(o.position, { y, duration: 0.95, ease: 'bounce.out' }, delay);
    });
    redrawShadows(3);
    return () => { tl.kill(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (still) return;
    const move = (e: PointerEvent) => { if (e.pointerType === 'mouse') pointer.current = { x: e.clientX / innerWidth - 0.5, y: e.clientY / innerHeight - 0.5 }; };
    addEventListener('pointermove', move, { passive: true });
    return () => removeEventListener('pointermove', move);
  }, [still]);

  useFrame(({ clock }, dt) => {
    const t = still ? 2 : clock.elapsedTime, p = THREE.MathUtils.clamp(progress.current ?? 0, 0, 1);
    const e = p * p * (3 - 2 * p), k = still ? 1 : 1 - Math.exp(-dt * 5);
    // Scrolling flies from the rooftops up to the fort while the day turns to evening.
    const from: V3 = narrow ? [2.6, 5.4, 25] : [-1.5, 4.7, 18.5], to: V3 = narrow ? [4.2, 6.8, 14] : [1.8, 6.6, 9.8];
    camera.position.x += (THREE.MathUtils.lerp(from[0], to[0], e) + pointer.current.x * 1.6 - camera.position.x) * k;
    camera.position.y += (THREE.MathUtils.lerp(from[1], to[1], e) - pointer.current.y * 0.7 - camera.position.y) * k;
    camera.position.z += (THREE.MathUtils.lerp(from[2], to[2], e) - camera.position.z) * k;
    const target: V3 = narrow ? [THREE.MathUtils.lerp(2.9, 4.6, e), THREE.MathUtils.lerp(6.6, 6.4, e), 0] : [THREE.MathUtils.lerp(-0.6, 3.2, e), THREE.MathUtils.lerp(4.5, 5.7, e), 0];
    look.current.lerp(new THREE.Vector3(...target), k);
    camera.lookAt(look.current);

    (scene.fog as THREE.Fog).color.lerpColors(DAY.fog, DUSK.fog, e);
    sun.current!.color.lerpColors(DAY.sun, DUSK.sun, e);
    hemi.current!.color.lerpColors(DAY.sky, DUSK.sky, e);

    clouds.current!.children.forEach((c, i) => { c.position.x = c.userData.x + Math.sin(t * 0.08 + i * 2) * 1.2; });
    kites.current!.children.forEach((c, i) => { c.rotation.z = Math.sin(t * 0.9 + i * 2) * 0.22; c.position.y = c.userData.y + Math.sin(t * 0.7 + i) * 0.25; c.rotation.y = Math.sin(t * 0.5 + i) * 0.35; });
    const u = (t * 0.028 + p * 0.25 + 0.16) % 1, at = flight.getPointAt(u), next = flight.getPointAt((u + 0.01) % 1);
    plane.current!.position.copy(at); plane.current!.lookAt(next); plane.current!.rotateZ(Math.sin(t * 1.3) * 0.25);

    const now = new Date(), m = now.getMinutes() + now.getSeconds() / 60;
    minute.current!.rotation.z = -(m / 60) * Math.PI * 2;
    hour.current!.rotation.z = -(((now.getHours() % 12) + m / 60) / 12) * Math.PI * 2;
    if (performance.now() < shadowUntil.current) gl.shadowMap.needsUpdate = true;
  });

  const poke = (o: THREE.Object3D, s: number) => {
    if (still || gsap.isTweening(o.scale)) return;
    redrawShadows(1);
    gsap.timeline().to(o.scale, { y: s * 0.72, x: s * 1.1, z: s * 1.1, duration: 0.11, ease: 'power2.out' }).to(o.scale, { x: s, y: s, z: s, duration: 0.75, ease: 'elastic.out(1.1, 0.4)' });
  };

  const hand = useMemo(() => {
    const make = (w: number, h: number, c: string) => { const g = new THREE.BoxGeometry(w, h, 0.02); g.translate(0, h / 2 - 0.03, 0); return { g, m: new THREE.MeshBasicMaterial({ color: c }) }; };
    return { hour: make(0.055, 0.22, C.ink), minute: make(0.035, 0.32, C.pink) };
  }, []);

  return (
    <>
      <hemisphereLight ref={hemi} args={['#dcebff', '#ffe9d1', 1.75]} />
      <directionalLight ref={sun} position={[-9, 15, 11]} intensity={2.1} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0006} shadow-normalBias={0.03}
        shadow-camera-left={-17} shadow-camera-right={17} shadow-camera-top={14} shadow-camera-bottom={-10} shadow-camera-near={1} shadow-camera-far={45} />
      <mesh rotation-x={-Math.PI / 2} receiveShadow position-y={-0.01}><planeGeometry args={[320, 170]} /><meshStandardMaterial map={extras.ground} roughness={1} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[-10.2, 0, 0]}><planeGeometry args={[0.08, 60]} /><meshBasicMaterial color="#ff8fae" /></mesh>
      <mesh receiveShadow castShadow position={[1.6, 0.04, 8.2]} rotation={[0, -0.95, 0]}><boxGeometry args={[0.95, 0.08, 7.5]} />
        {[0, 1, 2, 3, 4, 5].map((i) => <meshStandardMaterial key={i} attach={`material-${i}`} color={i === 2 ? '#ffffff' : '#f3bd3a'} map={i === 2 ? extras.ruler : null} roughness={0.5} />)}
      </mesh>
      <group ref={city}>
        {items.map((it, i) => (
          <mesh key={i} geometry={it.geo} material={material} position={it.pos} rotation-y={it.rot ?? 0} scale={it.scale ?? 1} castShadow receiveShadow
            onPointerDown={(e) => { e.stopPropagation(); poke(e.eventObject, it.scale ?? 1); }}>
            {i === 1 && <group position={[0, CLOCK.y, CLOCK.z + 0.045]}><mesh ref={hour} geometry={hand.hour.g} material={hand.hour.m} /><mesh ref={minute} geometry={hand.minute.g} material={hand.minute.m} position-z={0.015} /></group>}
          </mesh>
        ))}
      </group>
      <group ref={clouds} visible={!narrow}>
        {([[4.2, 12.4, -12, 1.7], [15.5, 11.2, -10, 1.6], [-19, 7.6, -12, 1.4]] as const).map(([x, y, z, s], i) => <mesh key={i} geometry={extras.clouds[i]} material={paper} position={[x, y, z]} scale={s} userData={{ x }} />)}
      </group>
      <group ref={kites} visible={!narrow}>
        {([[1.4, 8.2, -3, 0.95], [8.9, 9.4, -6, 1.0], [11.2, 7.2, -2, 1.15]] as const).map(([x, y, z, s], i) => <mesh key={i} geometry={extras.kites[i]} material={paper} position={[x, y, z]} scale={s} userData={{ y }} />)}
      </group>
      <mesh ref={plane} geometry={extras.plane} material={paper} scale={0.8} />
    </>
  );
}

export default function City({ progress, onReady, still }: CityProps) {
  const holder = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  // Nothing is drawn while the hero is off screen or the tab is hidden.
  useEffect(() => {
    let inView = true;
    const update = () => setVisible(inView && !document.hidden);
    const io = new IntersectionObserver(([e]) => { inView = e!.isIntersecting; update(); });
    io.observe(holder.current!);
    document.addEventListener('visibilitychange', update);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', update); };
  }, []);
  return (
    <div ref={holder} className="absolute inset-0">
      <Canvas flat shadows="percentage" dpr={[1, 1.75]} frameloop={visible ? 'always' : 'never'} gl={{ alpha: true, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: still }}
        camera={{ fov: 38, near: 0.5, far: 90, position: [-1.5, 4.7, 18.5] }} style={{ touchAction: 'pan-y' }}>
        <World progress={progress} onReady={onReady} still={still} />
      </Canvas>
    </div>
  );
}
