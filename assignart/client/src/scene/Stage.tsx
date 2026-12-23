import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { reducedMotion } from '../lib/motion.ts';

/** True when the visitor's device and settings suit live 3D. Otherwise photos are shown. */
export function canRender3d(): boolean {
  try {
    if (reducedMotion() || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return false;
    const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return false;
    // Without a graphics chip the browser draws 3D on the processor and scrolling stutters, so those devices get the photos.
    const info = gl.getExtension('WEBGL_debug_renderer_info'), by = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean((window as { force3d?: boolean }).force3d) || !/swiftshader|llvmpipe|software|basic render/i.test(by);
  } catch { return false; }
}
let able: boolean | undefined;
const never = () => () => {};
/** The server draws the moving version. A device that cannot run it switches to photos as soon as the page wakes up. */
export const use3d = () => useSyncExternalStore(never, () => (able ??= canRender3d()), () => true);
const STILLS = ['practical-file', 'assignment', 'homework', 'project-file', 'project-report'];
export const stillOf = (slug: string) => `/img/file-${STILLS.includes(slug) ? slug : 'other'}.webp`;

/** A file you can turn by hand. The 3D starts when it is near the screen and is released when it is far away. */
export default function Stage({ slug, pages, className = '' }: { slug: string; pages?: number; className?: string }) {
  const host = useRef<HTMLDivElement>(null), view = useRef<{ show(s: string): void; pages(n: number): void; destroy(): void } | null>(null);
  const now = useRef({ slug, pages }), [live, setLive] = useState(false);
  now.current = { slug, pages };
  useEffect(() => {
    if (!canRender3d()) return;
    let on = false, job = 0;
    const stop = () => { on = false; job++; view.current?.destroy(); view.current = null; setLive(false); };
    const start = async () => {
      on = true; const me = ++job;
      const { mountViewer } = await import('./viewer.ts').catch(() => ({ mountViewer: null }));
      if (!mountViewer || me !== job || !host.current) return;
      const v = await mountViewer(host.current, { ...now.current, onReady: () => me === job && setLive(true), onError: stop });
      if (me !== job) v.destroy(); else view.current = v;
    };
    const io = new IntersectionObserver(([e]) => { if (e!.isIntersecting && !on) void start(); else if (!e!.isIntersecting && on) stop(); }, { rootMargin: '60% 0px' });
    io.observe(host.current!);
    return () => { io.disconnect(); stop(); };
  }, []);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } view.current?.show(slug); }, [slug]);
  useEffect(() => { if (pages !== undefined) view.current?.pages(pages); }, [pages]);
  return (
    <div className={`relative ${className}`}>
      <img src={stillOf(slug)} alt="" loading="lazy" width={900} height={1000} className={`absolute inset-0 size-full object-contain transition-opacity duration-300 ${live ? 'opacity-0' : ''}`} />
      <div ref={host} aria-hidden className={`absolute inset-0 cursor-grab transition-opacity duration-300 data-[drag]:cursor-grabbing ${live ? '' : 'opacity-0'}`} />
    </div>
  );
}
