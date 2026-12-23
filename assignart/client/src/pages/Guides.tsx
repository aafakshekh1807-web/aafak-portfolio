import { ArrowRight, Check, Copy, Plus } from '@phosphor-icons/react';
import { guidePage, GUIDES, PAGES, type GuideBlock } from '@assignart/shared';
import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import PageHead from '../components/PageHead.tsx';
import { tintOf } from '../components/ServiceGrid.tsx';
import { ButtonLink } from '../components/ui.tsx';
import { stillOf } from '../scene/Stage.tsx';
import { NotFound } from './Info.tsx';

const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const anchor = (h: string) => h.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function Guides() {
  return (
    <>
      <PageHead title="Making it yourself? Start here." lead="Free guides to page order, front pages, certificates and formatting. Use them for any school or college." />
      <section className="wrap pb-20 pt-8 sm:pb-28"><ul className="grid gap-4 sm:grid-cols-2 sm:gap-5">{GUIDES.map((g) => (
        <li key={g.slug} style={{ background: tintOf(g.service) }} className="service stand group relative flex min-h-[21rem] flex-col overflow-hidden rounded-[1.75rem] sm:min-h-[26rem] sm:rounded-[2rem]">
          <div className="p-6 sm:p-8"><h2 className="max-w-[16ch] text-[1.6rem] sm:text-[2rem]"><Link to={`/guides/${g.slug}`} viewTransition className="after:absolute after:inset-0 after:content-['']">{g.heading}</Link></h2><p className="mt-3 max-w-[34ch]">{g.teaser}</p></div>
          <div className="relative mt-auto h-40 sm:h-52"><img src={stillOf(g.service)} alt="" loading="lazy" width={900} height={1000} className="service-photo absolute left-1/2 top-0 h-[190%] w-auto max-w-none" /><span aria-hidden className="absolute bottom-5 right-5 grid size-12 place-items-center rounded-full bg-white"><ArrowRight size={20} weight="bold" className="transition-transform duration-200 group-hover:translate-x-0.5" /></span></div>
        </li>))}</ul></section>
    </>
  );
}

/** A sheet of paper. `^` centres a line, `#` makes it the title, `|` splits columns. */
function Sheet({ label, lines }: { label: string; lines: string[] }) {
  if (lines[0]!.includes('|')) {
    const [head, ...rows] = lines.map((l) => l.split('|').map((x) => x.trim()));
    return <div className="overflow-x-auto"><table className="w-full border-collapse text-left text-[0.9rem] sm:text-base"><caption className="display pb-4 text-center text-2xl">{label}</caption><thead><tr>{head!.map((c) => <th key={c} scope="col" className="border border-[#c9ccd6] px-1.5 py-2 font-semibold sm:px-3">{c}</th>)}</tr></thead><tbody>{rows.map((r) => <tr key={r.join()}>{r.map((c, i) => <td key={i} className="border border-[#c9ccd6] px-1.5 py-2 sm:px-3">{c}</td>)}</tr>)}</tbody></table></div>;
  }
  const top = lines.filter((l) => !l.includes('|')), foot = lines.filter((l) => l.includes('|')).map((l) => l.split('|').map((x) => x.trim()));
  return (
    <div className="flex aspect-[210/260] flex-col justify-between border border-[#c9ccd6] p-5 text-center sm:p-9">
      <div className="grid gap-2">{top.map((l, i) => (l[0] === '#' ? <p key={l} className="display my-6 text-4xl sm:my-10 sm:text-5xl">{l.slice(1)}</p> : <p key={l} className={i === 0 ? 'text-xl font-semibold sm:text-2xl' : 'sm:text-lg'}>{l.slice(1)}</p>))}</div>
      <div className="grid grid-cols-2 gap-6 text-[0.95rem] sm:text-base">{[0, 1].map((k) => <div key={k} className={`grid content-start gap-1 ${k ? 'text-right' : 'text-left'}`}>{foot.map((r, i) => <p key={i} className={i ? '' : 'font-semibold'}>{r[k]}</p>)}</div>)}</div>
    </div>
  );
}
function Note({ label, lines }: { label: string; lines: string[] }) {
  const [done, setDone] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(lines.join('\n\n')); setDone(true); setTimeout(() => setDone(false), 2000); } catch { /* Clipboard blocked: the text can still be selected by hand. */ } };
  return <><p className="display text-center text-2xl">{label}</p><div className="mt-5 grid gap-4 whitespace-pre-wrap sm:text-lg">{lines.map((l) => <p key={l}>{l}</p>)}</div><button type="button" onClick={copy} className="btn btn-ink btn-sm mt-6">{done ? <Check size={18} weight="bold" /> : <Copy size={18} />}<span aria-live="polite">{done ? 'Copied' : 'Copy text'}</span></button></>;
}
const Block = ({ b }: { b: GuideBlock }) => (
  <section id={anchor(b.h)} className="scroll-mt-24">
    <h2 className="text-[1.9rem] sm:text-[2.4rem]">{b.h}</h2>
    {b.p?.map((x) => <p key={x} className="lead mt-4 text-soft">{x}</p>)}
    {b.steps && <ol className="mt-6 border-t border-line">{b.steps.map(([t, x], i) => <li key={t} className="flex gap-4 border-b border-line py-4 sm:gap-6"><span aria-hidden className="display w-7 shrink-0 text-xl text-blue">{i + 1}</span><div className="sm:grid sm:flex-1 sm:grid-cols-[13rem_1fr] sm:gap-6"><h3 className="text-lg">{t}</h3><p className="text-soft max-sm:mt-1">{x}</p></div></li>)}</ol>}
    {b.list && <ul className="mt-6 grid gap-3">{b.list.map((x) => <li key={x} className="flex gap-3 text-lg"><Check aria-hidden size={22} weight="bold" className="mt-1 shrink-0 text-blue" />{x}</li>)}</ul>}
    {b.sample && <div className="mt-8 rounded-[1.5rem] bg-wash p-4 sm:rounded-[2rem] sm:p-10"><div className="stand mx-auto max-w-xl bg-white p-5 shadow-[0_18px_50px_rgb(20_30_70/0.14)] sm:p-9">{b.sample.kind === 'page' ? <Sheet {...b.sample} /> : <Note {...b.sample} />}</div></div>}
  </section>
);

export default function GuidePage() {
  const g = guidePage(useLocation().pathname.split('/')[2] ?? '');
  if (!g) return <NotFound />;
  const service = PAGES.find((p) => p.service === g.service)!;
  return (
    <>
      <section style={{ background: `linear-gradient(${tintOf(g.service)}, #fff)` }} className="overflow-hidden">
        <div className="wrap rise pb-10 pt-24 sm:pb-14 sm:pt-32">
          <nav aria-label="Breadcrumb" className="mb-5 text-[0.95rem]"><ol className="flex flex-wrap items-center gap-2"><li><Link to="/" viewTransition className="underline-offset-4 hover:underline">Home</Link></li><li aria-hidden>/</li><li><Link to="/guides" viewTransition className="underline-offset-4 hover:underline">Guides</Link></li><li aria-hidden>/</li><li aria-current="page" className="font-semibold">{g.name}</li></ol></nav>
          <h1 className="h-page max-w-[17ch]">{g.heading}</h1><p className="lead mt-5 max-w-[46ch]">{g.lead}</p>
          <p className="mt-5 text-[0.95rem]">By AssignArt, Jodhpur. Updated <time dateTime={g.updated}>{day(g.updated)}</time></p>
        </div>
      </section>
      <div className="wrap grid grid-cols-[minmax(0,1fr)] gap-10 pb-20 pt-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16 lg:pt-10">
        <nav aria-label="On this page" className="rounded-2xl bg-wash p-5 lg:sticky lg:top-20 lg:self-start lg:bg-transparent lg:p-0"><h2 className="text-base tracking-normal">On this page</h2><ul className="mt-2">{g.blocks.map((b) => <li key={b.h}><a href={`#${anchor(b.h)}`} className="block py-1.5 text-soft hover:text-ink hover:underline hover:underline-offset-4">{b.h}</a></li>)}</ul></nav>
        <article className="grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-16 sm:gap-20">
          {g.blocks.map((b) => <Block key={b.h} b={b} />)}
          <section><h2 className="text-[1.9rem] sm:text-[2.4rem]">Questions students ask</h2><div className="mt-6 border-t border-line">{g.faqs.map((f) => <details key={f.q} name="guide-faq" className="group border-b border-line"><summary className="flex items-center justify-between gap-6 py-5"><h3 className="text-lg sm:text-[1.35rem]">{f.q}</h3><Plus size={22} className="shrink-0 transition-transform duration-200 group-open:rotate-45" /></summary><p className="max-w-[60ch] pb-6 text-soft">{f.a}</p></details>)}</div></section>
          <aside style={{ background: tintOf(g.service) }} className="relative overflow-hidden rounded-[2rem] p-7 sm:p-10"><div className="relative z-10 max-w-[24rem] max-sm:pb-52"><h2 className="text-[1.9rem] sm:text-[2.4rem]">In Jodhpur, and short of time?</h2><p className="mt-3 text-lg">Send us the brief. You see the price or a quotation before you decide.</p><div className="mt-6 flex flex-wrap gap-3"><ButtonLink to={`/order?service=${g.service}`}>Start an order</ButtonLink><ButtonLink to={service.path} tone="white">About this service</ButtonLink></div></div><img src={stillOf(g.service)} alt="" loading="lazy" width={900} height={1000} className="absolute -bottom-24 -right-16 w-72 sm:-right-8 sm:top-4 sm:w-80" /></aside>
        </article>
      </div>
      <section className="wrap pb-20 sm:pb-28"><h2 className="mb-5 text-2xl">More guides</h2><ul className="flex flex-wrap gap-3">{GUIDES.filter((x) => x !== g).map((x) => <li key={x.slug}><Link to={`/guides/${x.slug}`} viewTransition style={{ background: tintOf(x.service) }} className="inline-flex min-h-12 items-center rounded-full px-5 font-medium transition-transform active:scale-[0.97]">{x.name}</Link></li>)}</ul></section>
    </>
  );
}
