import { Star } from '@phosphor-icons/react';
import { Calculator } from '../components/Calculator.tsx';
import Faqs from '../components/Faqs.tsx';
import { ButtonLink } from '../components/ui.tsx';
import Features from '../home/Features.tsx';
import Flight from '../home/Flight.tsx';
import Hero, { CityStill } from '../home/Hero.tsx';
import Shelf from '../home/Shelf.tsx';
import { useSite } from '../lib/site.ts';

const WHY = [
  ['Same work, same price', 'A Class 8 file and a Class 12 file with the same pages cost the same.'],
  ['The total comes first', 'You see each charge on its own line before you place the order.'],
  ['Payments are checked', 'An order is marked paid only after the payment is confirmed, never from a screenshot alone.'],
  ['We are in Jodhpur', 'Your order is made and delivered locally, by people you can reach.'],
];

export function Reviews() {
  const { data: site } = useSite();
  const list = site?.content.testimonials ?? [];
  if (!list.length) return (
    <div className="flex flex-col items-start gap-5 rounded-[1.8rem] border-2 border-dashed border-[#a9bfe8] p-7 sm:flex-row sm:items-center sm:p-10">
      <Star aria-hidden size={58} weight="fill" className="shrink-0 text-marigold" />
      <div><h2 className="text-3xl">Student reviews will go here</h2><p className="mt-2 max-w-[56ch] text-soft">We are new, so there are none yet. We will only publish reviews from real students who agree to share them.</p></div>
    </div>
  );
  return <><h2 className="h-section mb-10">What students say</h2><ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">{list.map((t) => <li key={t.name + t.quote} className="tile p-6"><blockquote className="lead">“{t.quote}”</blockquote><p className="mt-4 font-bold">{t.name}</p>{t.detail && <p className="text-soft">{t.detail}</p>}</li>)}</ul></>;
}

export default function Home() {
  return (
    <>
      <Hero />
      <section className="wrap pb-24 pt-16 sm:pb-32"><h2 className="h-section mb-10 max-w-[16ch]">What do you need made?</h2><Shelf /></section>
      <section className="on-dark bg-blue text-white"><div className="wrap py-20 sm:py-28"><h2 className="h-section mb-12 max-w-[14ch] lg:mb-2">From brief to doorstep</h2><Flight /></div></section>
      <section className="wrap py-20 sm:py-28"><h2 className="h-section mb-10 max-w-[18ch]">Made for busy student weeks</h2><Features /></section>
      <section className="bg-marigold"><div className="wrap py-20 sm:py-28"><h2 className="h-section max-w-[15ch]">Priced by the page, never by your class</h2><p className="lead mb-9 mt-4 max-w-[46ch]">Choose the work and slide to your page count. This is the same calculation the order form uses.</p><Calculator /></div></section>
      <section className="bg-pink"><div className="wrap grid items-center gap-10 py-20 sm:py-24 lg:grid-cols-[1.2fr_1fr]">
        <div><h2 className="h-section max-w-[14ch]">College work? Get a quotation first</h2><p className="lead mt-4 max-w-[44ch]">College briefs are too different for one rate. Tell us your course, attach the guidelines, and we will read them before we price them.</p><ButtonLink to="/order?for=college" tone="ink" className="mt-8" magnetic>Ask for a quotation</ButtonLink></div>
        <img src="/img/obj-files.webp" alt="" loading="lazy" width={900} height={760} className="bob mx-auto w-full max-w-md" />
      </div></section>
      <section className="wrap grid gap-12 py-20 sm:py-28 lg:grid-cols-[1fr_1.35fr]">
        <h2 className="h-section lg:sticky lg:top-28 lg:self-start">Why students can trust us with it</h2>
        <ul className="grid gap-x-10 gap-y-9 sm:grid-cols-2">{WHY.map(([t, b]) => <li key={t} className="border-t-4 border-ink pt-4"><h3 className="text-2xl">{t}</h3><p className="mt-2 text-soft">{b}</p></li>)}</ul>
      </section>
      <section className="wrap pb-20 sm:pb-28"><Reviews /></section>
      <section className="bg-wash"><div className="wrap grid gap-10 py-20 sm:py-28 lg:grid-cols-[1fr_1.6fr]"><div><h2 className="h-section">Questions, answered</h2><ButtonLink to="/faqs" tone="white" small className="mt-6">All questions</ButtonLink></div><Faqs limit={5} /></div></section>
      <section className="relative overflow-hidden bg-[linear-gradient(#ff8fae,#ffd0a8_55%)]">
        <div className="wrap relative z-10 pt-24 text-center sm:pt-28"><h2 className="h-page mx-auto max-w-[13ch]">Get it off your desk</h2><p className="lead mx-auto mt-4 max-w-[40ch] font-medium">The form takes a few minutes, and your answers stay put if you go back a step.</p><ButtonLink to="/order" tone="ink" className="mt-8" magnetic>Place an order</ButtonLink></div>
        <CityStill dusk className="relative -mt-8 h-[26rem] w-full object-cover object-bottom sm:-mt-20 sm:h-[38rem]" />
      </section>
    </>
  );
}
