import { Pause, Play } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { use3d } from '../scene/Stage.tsx';

export const STEPS = [
  { title: 'Send the brief', body: 'Pick the work, add the pages and deadline, and upload your question paper or notes.' },
  { title: 'See the price', body: 'School work is priced on the spot. College work gets a quotation, and you decide.' },
  { title: 'We make it', body: 'Your file moves from work in progress to quality check. You can follow each step.' },
  { title: 'It reaches you', body: 'Delivered in and around Jodhpur, or collect it yourself if you prefer.' },
];
type City = { play(on: boolean): void; go(step: number): void; destroy(): void };

/** The four steps, played out in a small 3D Jodhpur. Pick a step to jump to it, or pause it. */
export default function Journey() {
  const ok = use3d(), box = useRef<HTMLDivElement>(null), host = useRef<HTMLDivElement>(null), city = useRef<City | null>(null), bars = useRef<(HTMLElement | null)[]>([]);
  const [step, setStep] = useState(0), [playing, setPlaying] = useState(true), [live, setLive] = useState(false), now = useRef({ step, playing });
  now.current = { step, playing };

  useEffect(() => {
    if (!ok) return;
    let on = false, job = 0;
    const stop = () => { on = false; job++; city.current?.destroy(); city.current = null; setLive(false); };
    const start = async () => {
      on = true; const me = ++job;
      const { mountCity } = await import('../scene/city.ts').catch(() => ({ mountCity: null }));
      if (!mountCity || me !== job || !host.current) return;
      const c = await mountCity(host.current, { start: now.current.step, playing: now.current.playing, onReady: () => me === job && setLive(true), onError: stop,
        onTime: (s, done) => { setStep(s); bars.current.forEach((b, i) => { if (b) b.style.transform = `scaleX(${i === s ? done : 0})`; }); } });
      if (me !== job) c.destroy(); else { city.current = c; c.play(now.current.playing); }
    };
    const io = new IntersectionObserver(([e]) => { if (e!.isIntersecting && !on) void start(); else if (!e!.isIntersecting && on) stop(); }, { rootMargin: '50% 0px' });
    io.observe(box.current!);
    return () => { io.disconnect(); stop(); };
  }, [ok]);

  const toggle = () => { city.current?.play(!playing); setPlaying(!playing); };
  return (
    <div className="wrap">
      <div ref={box} data-step={step} className="journey relative aspect-[1/1] overflow-hidden rounded-[1.75rem] sm:aspect-[16/10] lg:aspect-[2/1] lg:rounded-[2.5rem]">
        <img src={`/img/city-${step}.webp`} alt="A small 3D model of Jodhpur with blue houses, the fort, the AssignArt studio and a delivery scooter" loading="lazy" width={1600} height={800} className={`absolute inset-0 size-full object-cover transition-opacity duration-300 ${live ? 'opacity-0' : ''}`} />
        <div ref={host} aria-hidden className={`absolute inset-0 transition-opacity duration-300 ${live ? '' : 'opacity-0'}`} />
        {live && <button type="button" onClick={toggle} aria-label={playing ? 'Pause the animation' : 'Play the animation'} className="absolute bottom-3 right-3 grid size-11 place-items-center rounded-full bg-white/90 transition-transform active:scale-95 sm:bottom-5 sm:right-5">{playing ? <Pause size={20} weight="fill" /> : <Play size={20} weight="fill" />}</button>}
      </div>
      <ol className="mt-4 grid gap-1 sm:mt-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
        {STEPS.map(({ title, body }, i) => (
          <li key={title} className={`relative rounded-2xl px-4 py-4 transition-colors duration-300 lg:px-5 lg:py-5 ${i === step ? 'bg-blue-wash' : ''}`}>
            <span aria-hidden className="absolute inset-x-4 top-0 h-[3px] overflow-hidden rounded-full lg:inset-x-5"><span ref={(el) => { bars.current[i] = el; }} className="block h-full origin-left scale-x-0 rounded-full bg-blue" /></span>
            <h3 className="text-[1.3rem] lg:text-[1.45rem]"><button type="button" aria-current={i === step ? 'step' : undefined} onClick={() => { setStep(i); city.current?.go(i); }} className="flex w-full items-center gap-3 text-left font-[inherit] tracking-[inherit] after:absolute after:inset-0 after:content-['']"><span className={`grid size-8 shrink-0 place-items-center rounded-full text-base tracking-normal transition-colors duration-300 ${i === step ? 'bg-blue text-white' : 'bg-pale'}`}>{i + 1}</span>{title}</button></h3>
            <p className="mt-2 text-soft max-lg:pl-11">{body}</p>
          </li>))}
      </ol>
    </div>
  );
}
