import { PAGES } from '@assignart/shared';
import { ArrowRight } from '@phosphor-icons/react';
import { useRef } from 'react';
import { Link } from 'react-router';
import { Calculator } from '../components/Calculator.tsx';
import ServiceGrid from '../components/ServiceGrid.tsx';
import Faqs from '../components/Faqs.tsx';
import { ButtonLink, Title } from '../components/ui.tsx';
import CityFilm from '../home/CityFilm.tsx';
import Film from '../home/Film.tsx';
import Finale from '../home/Finale.tsx';
import Perks from '../home/Perks.tsx';
import { gsap, useGSAP, useReducedMotion } from '../lib/motion.ts';
import { useSite } from '../lib/site.ts';

export function Reviews() {
  const { data: site } = useSite(), list = site?.content.testimonials ?? [];
  if (!list.length) return <div className="max-w-2xl"><h2 className="h-section">Reviews, once we have earned them</h2><p className="lead mt-4 text-soft">We are new, so there are none yet. We will only publish reviews from real students who agree to share them.</p></div>;
  return <><h2 className="h-section mb-10">What students say</h2><ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{list.map((t) => <li key={t.name + t.quote} className="rounded-[1.75rem] bg-wash p-7"><blockquote className="lead">“{t.quote}”</blockquote><p className="mt-4 font-semibold">{t.name}</p>{t.detail && <p className="text-soft">{t.detail}</p>}</li>)}</ul></>;
}

/** The college report comes forward out of the dark as you scroll. */
function CollegeBand() {
  const root = useRef<HTMLElement>(null), reduce = useReducedMotion();
  useGSAP(() => {
    if (reduce) return;
    gsap.fromTo('img', { scale: 0.78, yPercent: 16, rotationY: -46, rotationX: 10, transformPerspective: 1200 }, { scale: 1.12, yPercent: -5, rotationY: 6, rotationX: 0, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'bottom top', scrub: 0.4 } });
  }, { scope: root, dependencies: [reduce] });
  return (
    <section ref={root} data-nav="dark" className="on-dark overflow-hidden bg-[radial-gradient(90%_110%_at_78%_45%,#8c2a41,#4b1020_55%,#2c0812)] text-white"><div className="wrap grid items-center gap-4 pb-10 pt-24 lg:min-h-[46rem] lg:grid-cols-[1.1fr_1fr] lg:py-16">
      <div><Title className="max-w-[12ch]">College work? Get a quotation first.</Title><p className="lead mt-5 max-w-[38ch] text-[#f3d9df]">College briefs are too different for one rate. Tell us your course, attach the guidelines, and we will read them before we price them.</p><ButtonLink to="/order?for=college" tone="white" className="mt-8">Ask for a quotation</ButtonLink></div>
      <img src="/img/file-project-report.webp" alt="" loading="lazy" width={900} height={1000} className="mx-auto w-full max-w-[34rem]" />
    </div></section>
  );
}

export default function Home() {
  const { data: site } = useSite();
  const gap = 'py-20 sm:py-28';
  return (
    <>
      <Film />
      <section className={`wrap ${gap}`}><div className="mb-8 sm:mb-12"><Title>What do you need made?</Title><p className="lead mt-3 text-soft">Tap one to start your order.</p></div><ServiceGrid /></section>
      <CityFilm title="From brief to doorstep." lead="Watch one order cross the city." />
      <section className="bg-blue-wash"><div className={`wrap ${gap}`}><div className="mb-8 text-center sm:mb-12"><Title className="mx-auto max-w-[17ch]">Priced by the page. Never by your class.</Title><p className="lead mx-auto mt-4 max-w-[42ch] text-soft">Slide to your page count and watch the file fill up. The order form uses this same calculation.</p></div><Calculator /></div></section>
      <CollegeBand />
      <Perks />
      {Boolean(site?.content.testimonials?.length) && <section className="wrap pb-20 sm:pb-28"><Reviews /></section>}
      <section className="wrap grid gap-8 pb-20 sm:pb-28 lg:grid-cols-[1fr_1.6fr]"><div><Title>Questions, answered.</Title><ButtonLink to="/faqs" tone="white" small className="mt-6">All questions</ButtonLink></div><Faqs limit={5} /></section>
      <section className="wrap pb-20 sm:pb-28">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-5 sm:mb-10"><div><Title>Making it yourself?</Title><p className="lead mt-3 text-soft">Free guides, with samples you can copy.</p></div><ButtonLink to="/guides" tone="white" small>All guides</ButtonLink></div>
        <ul className="border-t border-line">{PAGES.filter((p) => p.guide).map((p) => <li key={p.path} className="group relative flex items-center justify-between gap-6 border-b border-line py-5 sm:py-6"><h3 className="text-xl transition-transform duration-300 group-hover:translate-x-2 sm:text-[1.75rem]"><Link to={p.path} viewTransition className="after:absolute after:inset-0 after:content-['']">{p.name}</Link></h3><ArrowRight aria-hidden size={26} className="shrink-0 transition-transform duration-300 group-hover:-translate-x-1" /></li>)}</ul>
      </section>
      <Finale />
    </>
  );
}
