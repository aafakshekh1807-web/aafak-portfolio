import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { gsap, useGSAP, useReducedMotion } from '../lib/motion.ts';
import { useSite } from '../lib/site.ts';
import { ButtonLink } from '../components/ui.tsx';

const City = lazy(() => import('../scene/City.tsx'));

function canRender3d(): boolean {
  try {
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return false;
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2'));
  } catch { return false; }
}

export function CityStill({ className = '', dusk }: { className?: string; dusk?: boolean }) {
  const n = dusk ? 'city-dusk' : 'city-day';
  return <picture><source media="(max-aspect-ratio: 85/100)" srcSet={`/img/${n}-m.webp`} /><img src={`/img/${n}.webp`} alt="" className={className} width={2000} height={1200} decoding="async" /></picture>;
}

export default function Hero() {
  const root = useRef<HTMLElement>(null), progress = useRef(0);
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<'wait' | '3d' | 'still'>('wait');
  const { data: site } = useSite();

  // The headline paints first; the 3D code loads right after, so it never delays reading.
  useEffect(() => {
    if (reduce || !canRender3d()) { setMode('still'); return; }
    const id = requestAnimationFrame(() => setMode('3d'));
    return () => cancelAnimationFrame(id);
  }, [reduce]);

  useGSAP(() => {
    if (reduce) return;
    const tl = gsap.timeline({ scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: 0.5, onUpdate: (s) => { progress.current = s.progress; } } });
    tl.to('[data-day]', { yPercent: -45, autoAlpha: 0, duration: 0.42, ease: 'power1.in' }, 0)
      .to('[data-dusk-sky]', { opacity: 1, duration: 0.9 }, 0.1)
      .fromTo('[data-evening]', { y: 80, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.3, ease: 'power2.out' }, 0.5)
      .to({}, { duration: 0.2 });
  }, { scope: root, dependencies: [reduce] });

  const [first, ...rest] = (site?.content.heroTitle ?? 'Your file, finished.').split(' ');
  return (
    <section ref={root} className={reduce ? 'relative' : 'relative h-[205svh]'}>
      <div className="sticky top-0 h-svh min-h-[38rem] overflow-hidden bg-[linear-gradient(#5fa5ff,#cfe5ff_50%)]">
        <div data-dusk-sky className="absolute inset-0 opacity-0 bg-[linear-gradient(#ff8fae,#ffd0a8_40%)]" />
        {mode === '3d' && <Suspense fallback={null}><City progress={progress} /></Suspense>}
        {mode === 'still' && <CityStill className="absolute inset-0 size-full object-cover object-bottom" />}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-white to-transparent" />
        <div data-day className="wrap pointer-events-none relative pt-28 sm:pt-32">
          <h1 className="h-hero max-w-[9ch]">{first} {rest.join(' ')}</h1>
          <p className="lead mt-5 max-w-[34ch] font-medium">{site?.content.heroSubtitle ?? 'Assignments, practical files and project reports, made to your brief and delivered across Jodhpur.'}</p>
          <div className="pointer-events-auto mt-7 inline-flex flex-wrap gap-3.5"><ButtonLink to="/order" magnetic>Place an order</ButtonLink><ButtonLink to="/pricing" tone="white" magnetic>See prices</ButtonLink></div>
        </div>
        {!reduce && <p data-evening className="display wrap pointer-events-none invisible absolute inset-x-0 top-28 text-center text-[clamp(2.2rem,5.6vw,5rem)]">Smart Assignments<br />for Smart Students.</p>}
      </div>
    </section>
  );
}
