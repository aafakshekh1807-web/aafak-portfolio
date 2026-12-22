import { LockKey, MapPin, WhatsappLogo } from '@phosphor-icons/react';
import { useRef } from 'react';
import { Calculator } from '../components/Calculator.tsx';
import Faqs from '../components/Faqs.tsx';
import { ButtonLink } from '../components/ui.tsx';
import Film from '../home/Film.tsx';
import Lineup from '../home/Lineup.tsx';
import Steps from '../home/Steps.tsx';
import Words from '../home/Words.tsx';
import { gsap, useGSAP, useReducedMotion } from '../lib/motion.ts';
import { chatLink, useSite } from '../lib/site.ts';

const WHY = [
  ['Same work, same price', 'A Class 8 file and a Class 12 file with the same pages cost the same.'],
  ['The total comes first', 'You see each charge on its own line before you place the order.'],
  ['Payments are checked', 'An order is marked paid only after the payment is confirmed, never from a screenshot alone.'],
  ['We are in Jodhpur', 'Your order is made and delivered locally, by people you can reach.'],
];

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
    <section ref={root} data-nav="dark" className="on-dark overflow-hidden bg-black text-white"><div className="wrap grid items-center gap-4 pb-10 pt-24 lg:grid-cols-[1.1fr_1fr] lg:py-16">
      <div><h2 className="h-section max-w-[12ch]">College work? Get a quotation first.</h2><p className="lead mt-5 max-w-[38ch] text-mist">College briefs are too different for one rate. Tell us your course, attach the guidelines, and we will read them before we price them.</p><ButtonLink to="/order?for=college" tone="white" className="mt-8">Ask for a quotation</ButtonLink></div>
      <img src="/img/file-project-report.webp" alt="" loading="lazy" width={900} height={1000} className="mx-auto w-full max-w-[34rem]" />
    </div></section>
  );
}

export default function Home() {
  const { data: site } = useSite();
  const card = 'flex min-h-72 flex-col justify-between rounded-[1.75rem] p-7';
  return (
    <>
      <Film />
      <section className="wrap py-28 sm:py-44"><Words>Files need neat pages, labelled diagrams, the right sections and a deadline that does not move. We take care of all four.</Words></section>
      <section className="wrap pb-28 sm:pb-40"><h2 className="h-section mb-10 text-center sm:mb-14">What do you need made?</h2><Lineup /></section>
      <section className="pb-28 sm:pb-40"><h2 className="h-section wrap mb-10 sm:mb-14">From brief to doorstep.</h2><Steps /></section>
      <section className="bg-wash"><div className="wrap py-24 sm:py-36"><div className="mb-12 text-center sm:mb-16"><h2 className="h-section mx-auto max-w-[17ch]">Priced by the page. Never by your class.</h2><p className="lead mx-auto mt-5 max-w-[42ch] text-soft">Slide to your page count and watch the file fill up. The order form uses this same calculation.</p></div><Calculator /></div></section>
      <CollegeBand />
      <section className="wrap py-28 sm:py-40">
        <h2 className="h-section mb-12 max-w-[16ch] sm:mb-16">Why you can trust us with it.</h2>
        <ul className="grid gap-x-14 gap-y-10 sm:grid-cols-2">{WHY.map(([t, b]) => <li key={t} className="border-t border-line pt-6"><h3 className="text-[1.65rem]">{t}</h3><p className="lead mt-2 max-w-[36ch] text-soft">{b}</p></li>)}</ul>
        <ul className="mt-16 grid gap-5 lg:grid-cols-3">
          <li className={`${card} bg-ink text-white`}><LockKey aria-hidden size={44} weight="light" /><div><h3 className="text-2xl">Your files stay private</h3><p className="mt-2 text-mist">Only the signed-in AssignArt team can open what you upload.</p></div></li>
          <li className={`${card} bg-wash`}><MapPin aria-hidden size={44} weight="light" /><div><h3 className="text-2xl">Moved? Change the address</h3><p className="mt-2 text-soft">Send a new one any time before your order is out for delivery.</p></div></li>
          <li className={`${card} bg-wash`}><WhatsappLogo aria-hidden size={44} weight="light" /><div><h3 className="text-2xl">A person on WhatsApp</h3><p className="mb-5 mt-2 text-soft">Ask before you order, or after.</p><a href={chatLink(site)} target="_blank" rel="noreferrer" className="btn btn-ink btn-sm">Start a chat</a></div></li>
        </ul>
      </section>
      <section className="wrap pb-28 sm:pb-40"><Reviews /></section>
      <section className="wrap grid gap-10 pb-28 sm:pb-40 lg:grid-cols-[1fr_1.6fr]"><div><h2 className="h-section">Questions, answered.</h2><ButtonLink to="/faqs" tone="white" small className="mt-6">All questions</ButtonLink></div><Faqs limit={5} /></section>
      <section className="overflow-hidden bg-[linear-gradient(#fff,#f5f5f7_30%)] text-center">
        <div className="wrap pt-10"><h2 className="h-page">Get it off your desk.</h2><p className="lead mx-auto mt-5 max-w-[40ch] text-soft">The form takes a few minutes, and your answers stay put if you go back a step.</p><ButtonLink to="/order" className="mt-8">Place an order</ButtonLink></div>
        <img src="/img/files.webp" alt="" loading="lazy" width={1800} height={680} className="mx-auto w-full max-w-5xl max-sm:-ml-[45%] max-sm:w-[190%] max-sm:max-w-none" />
      </section>
    </>
  );
}
