import { Check, Plus } from '@phosphor-icons/react';
import { formatPaise, GUIDES, PAGES, servicePage } from '@assignart/shared';
import { Link, useLocation } from 'react-router';
import { Calculator } from '../components/Calculator.tsx';
import { tintOf } from '../components/ServiceGrid.tsx';
import { ButtonLink } from '../components/ui.tsx';
import { useSite } from '../lib/site.ts';
import Stage, { stillOf } from '../scene/Stage.tsx';
import { NotFound } from './Info.tsx';

/** A service's own page: what is usually inside such a file, what to send, its price and its questions. */
export default function ServicePage() {
  const slug = useLocation().pathname.split('/')[2] ?? '', page = servicePage(slug), { data: site } = useSite(), service = site?.services.find((s) => s.slug === slug);
  if (!page || (site && !service)) return <NotFound />;
  const priced = service?.forSchool && service.schoolMode === 'per_page', name = service?.name ?? PAGES.find((p) => p.service === slug)!.name, others = PAGES.filter((p) => p.service && p.service !== slug && (!site || site.services.some((s) => s.slug === p.service)));
  const guide = GUIDES.find((g) => g.service === slug);
  return (
    <>
      <section style={{ background: `linear-gradient(${tintOf(slug)}, #fff)` }} className="overflow-hidden">
        <div className="wrap grid items-center gap-6 pt-24 lg:min-h-[44rem] lg:grid-cols-[1.1fr_1fr] lg:pt-16">
          <div className="rise">
            <nav aria-label="Breadcrumb" className="mb-5 text-[0.95rem]"><ol className="flex flex-wrap items-center gap-2"><li><Link to="/" viewTransition className="underline-offset-4 hover:underline">Home</Link></li><li aria-hidden>/</li><li><Link to="/services" viewTransition className="underline-offset-4 hover:underline">Services</Link></li><li aria-hidden>/</li><li aria-current="page" className="font-semibold">{name}</li></ol></nav>
            <h1 className="h-section !text-[clamp(2.5rem,5.4vw,4.6rem)]">{page.heading}</h1><p className="lead mt-5 max-w-[42ch]">{page.lead}</p>
            {priced && <p className="mt-6"><strong className="display text-4xl">{formatPaise(service.ratePaise)}</strong> <span className="text-lg">a page for school work{service.isSample && ' (sample rate)'}</span></p>}
            <div className="mt-7 flex flex-wrap gap-3"><ButtonLink to={`/order?service=${slug}`}>Order now</ButtonLink><ButtonLink to={`/order?service=${slug}&for=college`} tone="white">College quotation</ButtonLink></div>
          </div>
          <Stage slug={slug} className="mx-auto h-[22rem] w-full max-w-[34rem] sm:h-[30rem] lg:h-[38rem]" />
        </div>
      </section>
      <section className="wrap grid gap-8 py-16 sm:py-24 lg:grid-cols-[1fr_1.3fr]"><h2 className="h-section max-w-[14ch]">What makes it a good one</h2><div className="lead grid content-start gap-5 text-soft">{page.about.map((x) => <p key={x}>{x}</p>)}{guide && <p><Link to={`/guides/${guide.slug}`} viewTransition className="link">{guide.name}: a free guide</Link></p>}</div></section>
      <section className="bg-wash"><div className="wrap py-16 sm:py-24"><h2 className="h-section">What is usually inside</h2><p className="lead mt-3 max-w-[46ch] text-soft">Your school or college format always comes first.</p>
        <ol className="mt-10 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">{page.inside.map(([t, b]) => <li key={t} className="stand rounded-[1.5rem] bg-white p-6"><h3 className="text-[1.35rem]">{t}</h3><p className="mt-2 text-soft">{b}</p></li>)}</ol></div></section>
      <section className="wrap grid items-center gap-10 py-16 sm:py-24 lg:grid-cols-2"><div><h2 className="h-section">What to send us</h2><ul className="mt-8 grid gap-4">{page.send.map((x) => <li key={x} className="lead flex gap-4"><Check aria-hidden size={26} weight="bold" className="mt-0.5 shrink-0 text-blue" />{x}</li>)}</ul></div>
        <img src={stillOf(slug)} alt={`3D picture of a ${name.toLowerCase()}`} loading="lazy" width={900} height={1000} className="mx-auto h-auto w-full max-w-md max-lg:hidden" /></section>
      {priced && <section className="bg-blue-wash"><div className="wrap py-16 sm:py-24"><h2 className="h-section mb-10 text-center">Work out your price</h2><Calculator start={slug} /></div></section>}
      <section className="wrap grid gap-8 py-16 sm:py-24 lg:grid-cols-[1fr_1.6fr]"><h2 className="h-section">{name} questions</h2>
        <div className="border-t border-line">{page.faqs.map((f) => <details key={f.q} name="service-faq" className="group border-b border-line"><summary className="flex items-center justify-between gap-6 py-5"><h3 className="text-lg sm:text-[1.35rem]">{f.q}</h3><Plus size={22} className="shrink-0 transition-transform duration-200 group-open:rotate-45" /></summary><p className="max-w-[60ch] pb-6 text-soft">{f.a}</p></details>)}</div></section>
      <section className="wrap pb-20 sm:pb-28"><h2 className="mb-5 text-2xl">Need something else?</h2><ul className="flex flex-wrap gap-3">{others.map((p) => <li key={p.path}><Link to={p.path} viewTransition style={{ background: tintOf(p.service!) }} className="inline-flex min-h-12 items-center rounded-full px-5 font-medium transition-transform active:scale-[0.97]">{p.name}</Link></li>)}</ul></section>
    </>
  );
}
