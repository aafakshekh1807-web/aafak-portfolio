import { useEffect, useRef, useState } from 'react';
import { ScrollTrigger, useGSAP, useReducedMotion } from '../lib/motion.ts';
import { use3d } from '../scene/Stage.tsx';
import Journey, { STEPS } from './Journey.tsx';

/** Which moment of the order each part of the scroll shows. The story rests where a step explains itself. */
const PACE: [number, number][] = [[0, 0.04], [0.2, 0.9], [0.27, 1.12], [0.44, 1.8], [0.5, 2.04], [0.72, 2.82], [0.78, 3.02], [0.96, 3.9], [1, 3.95]];
const timeAt = (p: number) => { let i = 0; while (i < PACE.length - 2 && p > PACE[i + 1]![0]) i++; const [a, x] = PACE[i]!, [b, y] = PACE[i + 1]!; return x + (y - x) * Math.min(1, Math.max(0, (p - a) / (b - a))); };
/** Where to scroll to land in the middle of each step. */
const STOP = [0.1, 0.38, 0.62, 0.97];

/** The order crosses the city as you scroll. Without 3D or with reduced motion, the four steps are shown as pictures. */
export default function CityFilm({ title, lead }: { title: string; lead: string }) {
  const ok = use3d(), reduce = useReducedMotion(), root = useRef<HTMLElement>(null), host = useRef<HTMLDivElement>(null), time = useRef(0.04), trigger = useRef<ScrollTrigger | null>(null), still = useRef(0);
  const [step, setStep] = useState(0), [live, setLive] = useState(false), [failed, setFailed] = useState(false), moving = ok && !reduce && !failed;

  useGSAP(() => {
    if (!moving) return;
    trigger.current = ScrollTrigger.create({ trigger: root.current, start: 'top top', end: 'bottom bottom', onUpdate: (s) => { time.current = timeAt(s.progress); setStep(Math.min(3, Math.floor(time.current))); } });
  }, { scope: root, dependencies: [moving], revertOnUpdate: true });

  useEffect(() => {
    if (!moving) return;
    let on = false, job = 0, city: { destroy(): void } | null = null;
    const stop = () => { on = false; job++; city?.destroy(); city = null; setLive(false); };
    const start = async () => {
      on = true; const me = ++job;
      try {
        const { mountCity } = await import('../scene/city.ts');
        if (me !== job || !host.current) return;
        const c = await mountCity(host.current, { time, start: time.current, aside: (portrait) => (portrait ? [0.13, 1] : [0.115, 1.27]), onReady: () => me === job && setLive(true), onError: () => setFailed(true) });
        if (me !== job) c.destroy(); else city = c;
      } catch (e) { console.error(e); if (me === job) setFailed(true); }
    };
    const io = new IntersectionObserver(([e]) => { if (e!.isIntersecting && !on) void start(); else if (!e!.isIntersecting && on) stop(); }, { rootMargin: '70% 0px' });
    io.observe(root.current!);
    return () => { io.disconnect(); stop(); };
  }, [moving]);

  if (!moving) return <section className="py-20 sm:py-28"><div className="wrap mb-8 sm:mb-12"><h2 className="h-section">{title}</h2><p className="lead mt-3 text-soft">{lead}</p></div><Journey /></section>;
  const go = (i: number) => { const t = trigger.current; if (t) scrollTo({ top: t.start + (t.end - t.start) * STOP[i]!, behavior: 'smooth' }); };
  return (
    <section ref={root} aria-label="How an order works" className="film relative h-[350svh] lg:h-[400svh]">
      <div data-step={step} data-nav={step === 3 ? 'dark' : undefined} className="city-sky sticky top-0 h-svh min-h-[36rem] overflow-hidden">
        <img src={`/img/city-${live ? still.current : (still.current = step)}.webp`} alt="A small 3D model of Jodhpur with blue houses, the fort, the AssignArt studio and a delivery scooter" loading="lazy" width={1600} height={800} className={`absolute bottom-0 left-1/2 h-[62%] w-auto max-w-none -translate-x-1/2 object-contain transition-opacity duration-300 lg:h-[80%] ${live ? 'opacity-0' : ''}`} />
        <div ref={host} aria-hidden className={`absolute inset-0 transition-opacity duration-500 ${live ? '' : 'opacity-0'}`} />
        <div className="wrap relative grid content-start gap-4 pt-20 lg:grid-cols-[1.25fr_1fr] lg:items-end lg:gap-10 lg:pt-24">
          <h2 className="h-section max-w-[12ch]">{title}</h2>
          <ol className="city-steps grid">
            {STEPS.map(({ title: t, body }, i) => <li key={t} data-on={i === step} className="col-start-1 row-start-1"><h3 className="text-[1.45rem] lg:text-[1.9rem]">{i + 1}. {t}</h3><p className="mt-1.5 max-w-[38ch] text-lg">{body}</p></li>)}
          </ol>
        </div>
        <nav aria-label="Steps of an order" className="absolute inset-x-0 bottom-8 hidden justify-center lg:flex">
          <ul className="relative flex overflow-hidden rounded-full bg-white p-1.5 text-ink shadow-[0_10px_40px_rgb(20_30_70/0.22)]">
            {STEPS.map(({ title: t }, i) => <li key={t}><button type="button" aria-current={i === step ? 'step' : undefined} onClick={() => go(i)} className={`min-h-11 rounded-full px-5 font-medium transition-colors duration-300 ${i === step ? 'bg-blue text-white' : 'hover:bg-wash'}`}>{t}</button></li>)}
          </ul>
        </nav>
      </div>
    </section>
  );
}
