import { useEffect, useRef, useState } from 'react';
import QuickOrder from './QuickOrder.tsx';
import { gsap, useGSAP, useReducedMotion } from '../lib/motion.ts';
import { useSite } from '../lib/site.ts';
import { canRender3d } from '../scene/Stage.tsx';

const PARTS = ['Cover', 'Index', 'Written work', 'Diagrams', 'Graphs'];
const BEATS = {
  apart: ['Everything in its place.', 'Cover, index, written work, diagrams and graphs, in the order your school asks for.'],
  write: ['Handwritten, line by line.', 'Or typed and printed. You choose when you order.'],
  done: ['Checked, then at your door.', 'Delivered in and around Jodhpur, or collect it yourself.'],
} as const;

function useHero() {
  const { data: site } = useSite();
  return { title: site?.content.heroTitle ?? 'Your file, finished.', sub: site?.content.heroSubtitle ?? 'Assignments, practical files and project reports, made to your brief and delivered across Jodhpur.' };
}
const HeroWords = () => {
  const { title, sub } = useHero();
  return (
    <div className="pointer-events-auto flex flex-col items-center text-center wide:max-w-[min(41vw,33rem)] wide:items-start wide:text-left">
      <h1 className="h-hero rise">{title}</h1><p className="lead rise mt-4 max-w-[36ch] text-[#4a4c55] wide:mt-6 [animation-delay:80ms]">{sub}</p>
      <div className="rise mt-6 w-full max-wide:flex max-wide:justify-center wide:mt-8 [animation-delay:140ms]"><QuickOrder /></div>
    </div>
  );
};
/** Framed exactly like the first moment of the film, so the live scene can fade in over it unseen. */
const Poster = ({ hide }: { hide?: boolean }) => (
  <picture className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${hide ? 'opacity-0' : ''}`}>
    <source media="(max-aspect-ratio: 85/100)" srcSet="/img/film-hero-m.webp" />
    <img src="/img/film-hero.webp" alt="Three spiral-bound student files with yellow, blue and green covers" fetchPriority="high" width={1800} height={1000} className="absolute left-1/2 top-0 h-full w-auto max-w-none -translate-x-1/2" />
  </picture>
);

/** The same story as plain sections with photos: for reduced motion, data saver, or no WebGL. */
function StillFilm() {
  return (
    <>
      <section className="hero-sky relative h-svh min-h-[42rem] overflow-hidden"><Poster /><div className="wrap relative h-full pt-20 wide:flex wide:items-center wide:pt-10"><HeroWords /></div></section>
      {(['apart', 'write', 'done'] as const).map((k) => (
        <section key={k} data-nav={k === 'apart' ? 'dark' : undefined} className={`overflow-hidden ${k === 'apart' ? 'bg-black text-white' : 'bg-wash'}`}><div className="wrap pt-20 text-center sm:pt-28"><h2 className="h-section">{BEATS[k][0]}</h2><p className={`lead mx-auto mt-4 max-w-[40ch] ${k === 'apart' ? 'text-mist' : 'text-soft'}`}>{BEATS[k][1]}</p><img src={`/img/film-${k}.webp`} alt="" loading="lazy" width={1500} height={900} className="mx-auto mt-6 w-full max-w-5xl" /></div></section>))}
    </>
  );
}

/** One file, one take. Scroll turns it, takes it apart, writes a page and puts it back together. */
export default function Film() {
  const root = useRef<HTMLElement>(null), stage = useRef<HTMLDivElement>(null), tags = useRef<(HTMLElement | null)[]>([]), progress = useRef(0), film = useRef<{ wake(): void; destroy(): void } | null>(null);
  const reduce = useReducedMotion(), [ok] = useState(canRender3d), [live, setLive] = useState(false), [failed, setFailed] = useState(false);
  const moving = ok && !reduce && !failed;

  // The headline and photo paint first. The 3D code loads after, so it never delays reading.
  useEffect(() => {
    if (!moving) return;
    let gone = false;
    const id = requestAnimationFrame(async () => {
      try {
        const { mountFilm } = await import('../scene/film.ts');
        if (gone || !stage.current) return;
        const f = await mountFilm(stage.current, { progress, labels: () => tags.current, onReady: () => !gone && setLive(true), onError: () => setFailed(true) });
        if (gone) f.destroy(); else film.current = f;
      } catch (e) { console.error(e); if (!gone) setFailed(true); }
    });
    return () => { gone = true; cancelAnimationFrame(id); film.current?.destroy(); film.current = null; setLive(false); };
  }, [moving]);

  useGSAP(() => {
    if (!moving) return;
    const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: 0.4, onUpdate: (s) => { progress.current = s.progress; film.current?.wake(); stage.current!.parentElement!.dataset.nav = s.progress > 0.1 && s.progress < 0.5 ? 'dark' : ''; } } });
    const show = (k: string, from: number, to: number) => { tl.fromTo(k, { autoAlpha: 0, y: 44 }, { autoAlpha: 1, y: 0, duration: 0.035, ease: 'power2.out' }, from); if (to < 1) tl.to(k, { autoAlpha: 0, y: -36, duration: 0.03, ease: 'power1.in' }, to); };
    tl.to('[data-hero]', { autoAlpha: 0, y: -70, duration: 0.055 }, 0.015)
      .to('[data-night]', { opacity: 1, duration: 0.07 }, 0.065).to('[data-day]', { opacity: 0, duration: 0.02 }, 0.2).to('[data-night]', { opacity: 0, duration: 0.07 }, 0.47);
    show('[data-line]', 0.125, 0.205); show('[data-apart]', 0.275, 0.44); show('[data-write]', 0.56, 0.79); show('[data-done]', 0.885, 1);
    tl.set({}, {}, 1);
  }, { scope: root, dependencies: [moving], revertOnUpdate: true });

  if (!moving) return <StillFilm />;
  const words = 'absolute inset-x-0 pointer-events-none';
  return (
    <section ref={root} aria-label="How a file is made" className="relative h-[440svh] lg:h-[520svh]">
      <div className="sticky top-0 h-svh min-h-[38rem] overflow-hidden bg-wash">
        <div data-day className="hero-sky absolute inset-0" />
        <div data-night className="absolute inset-0 bg-black opacity-0" />
        <div data-line className={`${words} invisible inset-y-0 text-white`}><p className="display absolute left-[4vw] top-[13svh] text-[2.7rem] leading-none sm:text-[4rem] lg:top-1/2 lg:text-[clamp(2.4rem,calc((46vw-31svh)/5.6),7rem)] lg:-translate-y-1/2">Smart<br />Assignments</p><p className="display absolute bottom-[11svh] right-[4vw] text-right text-[2.7rem] leading-none sm:text-[4rem] lg:text-[clamp(2.4rem,calc((46vw-31svh)/5.6),7rem)] lg:bottom-auto lg:top-1/2 lg:-translate-y-1/2 lg:text-left">for Smart<br />Students.</p></div>
        <Poster hide={live} />
        <div ref={stage} aria-hidden className={`absolute inset-0 transition-opacity duration-300 ${live ? '' : 'opacity-0'}`} />
        <div aria-hidden className="pointer-events-none absolute inset-0">{PARTS.map((p, i) => <div key={p} ref={(el) => { tags.current[i] = el; }} className={`tag ${i === 2 ? 'tag-long' : ''}`}><span>{p}</span></div>)}</div>
        <div data-hero className={`${words} wrap inset-y-0 pt-20 wide:flex wide:items-center wide:pt-10`}><HeroWords /></div>
        <div data-apart className={`${words} wrap invisible top-0 pt-24 text-center text-white sm:pt-28`}><h2 className="h-section">{BEATS.apart[0]}</h2><p className="lead mx-auto mt-3 max-w-[40ch] text-mist">{BEATS.apart[1]}</p></div>
        <div data-write className={`${words} wrap invisible top-0 pt-24 lg:top-1/2 lg:-translate-y-1/2 lg:pt-0`}><h2 className="h-section max-w-[10ch]">{BEATS.write[0]}</h2><p className="lead mt-4 max-w-[24ch] text-soft">{BEATS.write[1]}</p></div>
        <div data-done className={`${words} wrap invisible top-0 pt-24 text-center sm:pt-28`}><h2 className="h-section">{BEATS.done[0]}</h2><p className="lead mx-auto mt-3 max-w-[40ch] text-soft">{BEATS.done[1]}</p></div>
      </div>
    </section>
  );
}
