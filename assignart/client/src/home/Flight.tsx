import { useRef } from 'react';
import { gsap, useGSAP, useReducedMotion } from '../lib/motion.ts';

export const STEPS = [
  { title: 'Send the brief', body: 'Pick the work, add the pages and deadline, and upload your question paper or notes.' },
  { title: 'See the price', body: 'School work is priced on the spot. College work gets a quotation, and you decide.' },
  { title: 'We make it', body: 'Your file moves from work in progress to quality check. You can follow each step.' },
  { title: 'It reaches you', body: 'Delivered in and around Jodhpur, or collect it yourself if you prefer.' },
];

export const Plane = ({ at }: { at?: string }) => <g data-plane transform={at}><path d="M34 0-24-22l12 20z" fill="#fff" /><path d="M34 0-12-2l-12 24z" fill="#a9d0ff" /><path d="M34 0-12-2l-3 13z" fill="#5a8fe8" /></g>;

/** The plane follows the reader down the four steps. */
export default function Flight() {
  const root = useRef<HTMLDivElement>(null), reduce = useReducedMotion();
  useGSAP(() => {
    if (reduce) return;
    const mm = gsap.matchMedia();
    mm.add('(min-width: 64rem)', () => {
      const st = { trigger: root.current, start: 'top 72%', end: 'bottom 62%', scrub: 0.6 };
      gsap.to('[data-wide] [data-plane]', { motionPath: { path: '#flight', align: '#flight', autoRotate: true, alignOrigin: [0.5, 0.5] }, ease: 'none', scrollTrigger: st });
      gsap.fromTo('[data-trail]', { strokeDashoffset: 1 }, { strokeDashoffset: 0, ease: 'none', scrollTrigger: st });
    });
    mm.add('(max-width: 63.99rem)', () => {
      gsap.fromTo('[data-tall]', { top: 0 }, { top: '100%', ease: 'none', scrollTrigger: { trigger: root.current, start: 'top 55%', end: 'bottom 55%', scrub: 0.5 } });
    });
    return () => mm.revert();
  }, { scope: root, dependencies: [reduce] });
  return (
    <div ref={root} className="relative">
      <svg data-wide viewBox="0 0 1200 330" className="hidden w-full overflow-visible lg:block" aria-hidden>
        <path id="flight" d="M20 250C110 250 120 90 250 90s170 170 330 150S760 60 900 80s170 150 280 60" fill="none" stroke="#7fa8ff" strokeWidth="4" strokeDasharray="2 14" strokeLinecap="round" />
        <path data-trail pathLength={1} d="M20 250C110 250 120 90 250 90s170 170 330 150S760 60 900 80s170 150 280 60" fill="none" stroke="#ffb21a" strokeWidth="7" strokeLinecap="round" strokeDasharray="1" strokeDashoffset={reduce ? 0 : 1} />
        <Plane at={reduce ? 'translate(1180 140) rotate(-35)' : undefined} />
      </svg>
      <ol className="relative grid gap-10 pl-14 lg:-mt-4 lg:grid-cols-4 lg:gap-8 lg:pl-0">
        <li aria-hidden className="absolute bottom-0 left-4 top-0 w-1 rounded bg-white/25 lg:hidden"><svg data-tall viewBox="-30 -30 70 60" className="absolute -left-6 w-13 -translate-y-1/2 rotate-90 overflow-visible"><Plane /></svg></li>
        {STEPS.map((s, i) => (
          <li key={s.title}><p className="display text-5xl text-marigold lg:text-6xl">{i + 1}</p><h3 className="mt-2 text-2xl">{s.title}</h3><p className="mt-2">{s.body}</p></li>
        ))}
      </ol>
    </div>
  );
}
