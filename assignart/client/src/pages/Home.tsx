import { LockKey, MapPin, Scales, WhatsappLogo } from '@phosphor-icons/react';
import { useRef } from 'react';
import { Calculator } from '../components/Calculator.tsx';
import ServiceGrid from '../components/ServiceGrid.tsx';
import Faqs from '../components/Faqs.tsx';
import { ButtonLink } from '../components/ui.tsx';
import Film from '../home/Film.tsx';
import Journey from '../home/Journey.tsx';
import { gsap, useGSAP, useReducedMotion } from '../lib/motion.ts';
import { chatLink, useSite } from '../lib/site.ts';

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
    gsap.fromTo('img', { scale: 0.8, yPercent: 12 }, { scale: 1.06, yPercent: -4, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'bottom top', scrub: 0.4 } });
  }, { scope: root, dependencies: [reduce] });
  return (
    <section ref={root} className="overflow-hidden bg-[#f8dbe1]"><div className="wrap grid items-center gap-4 pb-10 pt-24 lg:grid-cols-[1.1fr_1fr] lg:py-16">
      <div><h2 className="h-section max-w-[12ch]">College work? Get a quotation first.</h2><p className="lead mt-5 max-w-[38ch] ">College briefs are too different for one rate. Tell us your course, attach the guidelines, and we will read them before we price them.</p><ButtonLink to="/order?for=college" tone="ink" className="mt-8">Ask for a quotation</ButtonLink></div>
      <img src="/img/file-project-report.webp" alt="" loading="lazy" width={900} height={1000} className="mx-auto w-full max-w-[34rem]" />
    </div></section>
  );
}

export default function Home() {
  const { data: site } = useSite();
  const card = 'stand flex min-h-60 flex-col justify-between gap-8 rounded-[1.75rem] p-6 sm:p-7', gap = 'py-20 sm:py-28';
  return (
    <>
      <Film />
      <section className={`wrap ${gap}`}><div className="mb-8 sm:mb-12"><h2 className="h-section">What do you need made?</h2><p className="lead mt-3 text-soft">Tap one to start your order.</p></div><ServiceGrid /></section>
      <section className="pb-20 sm:pb-28"><div className="wrap mb-8 sm:mb-12"><h2 className="h-section">From brief to doorstep.</h2><p className="lead mt-3 text-soft">Watch one order cross the city.</p></div><Journey /></section>
      <section className="bg-blue-wash"><div className={`wrap ${gap}`}><div className="mb-8 text-center sm:mb-12"><h2 className="h-section mx-auto max-w-[17ch]">Priced by the page. Never by your class.</h2><p className="lead mx-auto mt-4 max-w-[42ch] text-soft">Slide to your page count and watch the file fill up. The order form uses this same calculation.</p></div><Calculator /></div></section>
      <CollegeBand />
      <section className={`wrap ${gap}`}>
        <h2 className="h-section mb-8 max-w-[18ch] sm:mb-12">Easy on you, start to finish.</h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          <li className={`${card} bg-[#d9e5ff]`}><Scales aria-hidden size={44} weight="light" /><div><h3 className="text-2xl">You see the total first</h3><p className="mt-2 max-w-[44ch]">Every charge is on its own line before you order. Class 8 and Class 12 pay the same for the same pages.</p></div></li>
          <li className={`${card} bg-ink text-white`}><LockKey aria-hidden size={44} weight="light" /><div><h3 className="text-2xl">Your files stay private</h3><p className="mt-2 max-w-[44ch] text-pale">Only the signed-in AssignArt team can open what you upload.</p></div></li>
          <li className={`${card} bg-[#ffe9b3]`}><MapPin aria-hidden size={44} weight="light" /><div><h3 className="text-2xl">Moved? Change the address</h3><p className="mt-2 max-w-[44ch]">Send a new one any time before your order is out for delivery.</p></div></li>
          <li className={`${card} bg-[#cfeee2]`}><WhatsappLogo aria-hidden size={44} weight="light" /><div className="flex flex-wrap items-end justify-between gap-4"><div><h3 className="text-2xl">A person on WhatsApp</h3><p className="mt-2">Ask before you order, or after.</p></div><a href={chatLink(site)} target="_blank" rel="noreferrer" className="btn btn-ink btn-sm">Start a chat</a></div></li>
        </ul>
      </section>
      {Boolean(site?.content.testimonials?.length) && <section className="wrap pb-20 sm:pb-28"><Reviews /></section>}
      <section className="wrap grid gap-8 pb-20 sm:pb-28 lg:grid-cols-[1fr_1.6fr]"><div><h2 className="h-section">Questions, answered.</h2><ButtonLink to="/faqs" tone="white" small className="mt-6">All questions</ButtonLink></div><Faqs limit={5} /></section>
      <section className="overflow-hidden bg-[linear-gradient(#fff,#cfe0ff)] text-center">
        <div className="wrap pt-6"><h2 className="h-page">Get it off your desk.</h2><p className="lead mx-auto mt-5 max-w-[40ch] text-soft">Four short steps. Your answers stay put if you go back.</p><ButtonLink to="/order" className="mt-8">Place an order</ButtonLink></div>
        <img src="/img/files.webp" alt="" loading="lazy" width={1800} height={680} className="mx-auto w-full max-w-5xl max-sm:-ml-[45%] max-sm:w-[190%] max-sm:max-w-none" />
      </section>
    </>
  );
}
