import { useEffect, useRef, useState, type RefObject } from 'react';
import { useReducedMotion } from '../lib/motion.ts';
import { use3d } from './Stage.tsx';

export interface SceneHooks { onReady: () => void; onError: () => void }
/** Starts a 3D scene when its place is near the screen and frees it when it is far away. `live` turns true once it has drawn. */
export function useScene<T extends { destroy(): void }>(host: RefObject<HTMLElement | null>, mount: (el: HTMLElement, hooks: SceneHooks) => Promise<T>) {
  const ok = use3d(), reduce = useReducedMotion(), [live, setLive] = useState(false), [failed, setFailed] = useState(false), scene = useRef<T | null>(null), how = useRef(mount), on = ok && !reduce && !failed;
  how.current = mount;
  useEffect(() => {
    if (!on) return;
    let near = false, job = 0;
    const stop = () => { near = false; job++; scene.current?.destroy(); scene.current = null; setLive(false); };
    const start = async () => {
      near = true; const me = ++job;
      try {
        if (!host.current) return;
        const s = await how.current(host.current, { onReady: () => me === job && setLive(true), onError: () => setFailed(true) });
        if (me !== job) s.destroy(); else scene.current = s;
      } catch (e) { console.error(e); if (me === job) setFailed(true); }
    };
    const io = new IntersectionObserver(([e]) => { if (e!.isIntersecting && !near) void start(); else if (!e!.isIntersecting && near) stop(); }, { rootMargin: '50% 0px' });
    io.observe(host.current!);
    return () => { io.disconnect(); stop(); };
  }, [on]);
  return { live, scene };
}
