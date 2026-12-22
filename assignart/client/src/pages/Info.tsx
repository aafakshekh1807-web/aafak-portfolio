import { WhatsappLogo } from '@phosphor-icons/react';
import { contactMessageSchema, formatPaise, SCHOOL_CLASSES } from '@assignart/shared';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Calculator } from '../components/Calculator.tsx';
import Faqs from '../components/Faqs.tsx';
import PageHead from '../components/PageHead.tsx';
import { Button, ButtonLink, Field, Loading, LoadError, Notice } from '../components/ui.tsx';
import { BOOKS, priceLabel } from '../home/Shelf.tsx';
import Flight from '../home/Flight.tsx';
import { api, ApiError } from '../lib/api.ts';
import { chatLink, useSite, type SiteService } from '../lib/site.ts';

const Close = ({ title, to = '/order', label = 'Place an order' }: { title: string; to?: string; label?: string }) => (
  <section className="bg-marigold"><div className="wrap flex flex-col items-start justify-between gap-8 py-16 sm:py-20 md:flex-row md:items-center"><h2 className="h-section max-w-[16ch]">{title}</h2><ButtonLink to={to} tone="ink" magnetic>{label}</ButtonLink></div></section>
);

export function About() {
  const { data: site } = useSite();
  return (
    <>
      <PageHead tone="sky" image="obj-clock" title="A Jodhpur studio for student files" lead="AssignArt makes assignments, practical files and project reports for students in Classes 8 to 12 and in college." />
      <section className="wrap grid gap-12 py-20 sm:py-28 lg:grid-cols-2">
        <h2 className="h-section">Schoolwork piles up. Paperwork should not be the reason you fall behind.</h2>
        <div className="lead grid content-start gap-5 text-soft">
          <p>Files need neat pages, labelled diagrams, the right sections and a deadline that does not move. We take care of the documentation, to the format your school or college asks for.</p>
          <p>You send the brief and your reference material. You see the price first. Then you can follow the work until it is in your hands.</p>
          <p>We are starting in {site?.serviceArea.label ?? 'Jodhpur, Rajasthan'}, so orders are made and delivered close to you.</p>
        </div>
      </section>
      <section className="bg-wash"><div className="wrap py-20 sm:py-24"><h2 className="h-section mb-10">What we ask of you</h2>
        <ul className="grid gap-8 md:grid-cols-3">{[['Read your file', 'Go through it before you submit it. You may be asked about it, and it helps you learn the topic.'], ['Know your rules', 'Follow what your school or college allows. If you are unsure, ask your teacher first.'], ['Be clear with us', 'The better the brief, the better the file. Send the exact format if you have one.']].map(([t, b]) => <li key={t} className="border-t-4 border-ink pt-4"><h3 className="text-2xl">{t}</h3><p className="mt-2 text-soft">{b}</p></li>)}</ul></div></section>
      <Close title="Tell us what is on your desk" />
    </>
  );
}

function ServiceRows({ filter }: { filter?: (s: SiteService) => boolean }) {
  const { data: site, error, refetch } = useSite();
  if (error) return <LoadError error={error} retry={refetch} />;
  if (!site) return <Loading label="Loading services" />;
  return (
    <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {site.services.filter(filter ?? (() => true)).map((s) => {
        const b = BOOKS[site.services.indexOf(s) % BOOKS.length]!;
        return (
          <li key={s.id} className={`flex min-h-80 flex-col rounded-3xl p-7 pb-9 ${b.bg}`} style={{ boxShadow: `inset 0 -8px 0 ${b.edge}` }}>
            <h3 className="text-4xl">{s.name}</h3><p className="mt-3">{s.description}</p>
            <div className="mt-auto pt-6"><p className="mb-4 font-bold">{priceLabel(s)}</p><ButtonLink to={`/order?service=${s.slug}`} tone={b.btn} small>Order this</ButtonLink></div>
          </li>
        );
      })}
    </ul>
  );
}

export const Services = () => (
  <>
    <PageHead tone="marigold" image="obj-files" title="Every kind of file, one place to order" lead="Pick the closest match. If nothing fits, choose Something else and describe it." />
    <section className="wrap py-20 sm:py-24"><ServiceRows /></section>
    <Close title="Not sure which one it is? Start anyway" />
  </>
);

const amount = (c: SiteService['charges'][number]) => (c.amountType === 'percent' ? `${c.amount / 100}%` : c.amountType === 'per_page' ? `${formatPaise(c.amount)} a page` : formatPaise(c.amount));
const when = (c: SiteService['charges'][number]) => ({ urgent: `Deadline within ${c.withinHours} hours`, material: 'If AssignArt brings the materials', discount: c.minPages ? `From ${c.minPages} pages` : 'On every order', additional: c.optional ? 'Only if you choose it' : 'On every order', complexity: c.optional ? 'Only if you choose it' : 'On every order' })[c.kind];

export function Pricing() {
  const { data: site, error, refetch } = useSite();
  const priced = site?.services.filter((s) => s.forSchool && s.schoolMode === 'per_page') ?? [], quoted = site?.services.filter((s) => !priced.includes(s)) ?? [];
  return (
    <>
      <PageHead tone="blue" title="Pay for the work and the pages" lead="Your class is never part of the price. Move the slider and see for yourself." />
      <section className="wrap py-16 sm:py-20"><Calculator /></section>
      <section className="bg-wash"><div className="wrap py-20">
        <h2 className="h-section mb-3">Current rates for school work</h2>
        {priced.some((s) => s.isSample) && <Notice tone="warn" className="mb-8 max-w-2xl"><strong>These are sample rates.</strong> AssignArt will set final prices before launch.</Notice>}
        {error ? <LoadError error={error} retry={refetch} /> : !site ? <Loading /> : priced.length === 0 ? <p className="lead">Every order is priced by quotation right now.</p> : (
          <div className="grid gap-4 lg:grid-cols-2">{priced.map((s) => (
            <article key={s.id} className="tile p-6"><div className="flex items-baseline justify-between gap-4"><h3 className="text-2xl">{s.name}</h3><p className="whitespace-nowrap"><strong className="display text-3xl">{formatPaise(s.ratePaise)}</strong> a page</p></div>
              <p className="mt-1 text-soft">Minimum {s.minPages} {s.minPages === 1 ? 'page' : 'pages'}</p>
              {s.charges.length > 0 && <details className="mt-4 border-t border-line pt-3"><summary className="font-semibold text-blue underline underline-offset-4">Extra charges and when they apply</summary>
                <ul className="mt-2">{s.charges.map((c) => <li key={c.id} className="flex justify-between gap-6 border-b border-line py-2 last:border-0"><span>{c.label}<span className="block text-[0.95rem] text-soft">{when(c)}</span></span><span className="num whitespace-nowrap font-semibold">{c.kind === 'discount' ? '−' : ''}{amount(c)}</span></li>)}</ul></details>}
            </article>))}</div>)}
        {quoted.length > 0 && <p className="lead mt-8">Priced by quotation: {quoted.map((s) => s.name).join(', ')}.</p>}
        {site && <p className="mt-3 text-soft">Delivery in the service area: {site.business.deliveryFeePaise > 0 ? formatPaise(site.business.deliveryFeePaise) : 'no separate charge at the moment'}.</p>}
      </div></section>
      <Close title="College work is quoted, not calculated" to="/order?for=college" label="Ask for a quotation" />
    </>
  );
}

export const HowItWorks = () => (
  <>
    <PageHead tone="blue" title="Four steps, and you can see all of them" lead="Here is what happens between sending your brief and holding your file." />
    <section className="on-dark bg-blue text-white"><div className="wrap pb-24"><Flight /></div></section>
    <section className="wrap grid gap-14 py-20 sm:py-28 lg:grid-cols-2">
      {[['For school students', ['Choose your class and the type of work.', 'Add pages, deadline and any extras.', 'See the total and pick how to pay.', 'We confirm the order and start.'], '/order?for=school', 'Order school work'], ['For college students', ['Tell us your college, course and semester.', 'Attach the guidelines or a sample.', 'We read it and send a quotation to your order page.', 'Accept it to continue, or decline it. You owe nothing until you accept.'], '/order?for=college', 'Ask for a quotation']].map(([t, list, to, l]) => (
        <div key={t as string}><h2 className="h-section mb-6">{t}</h2><ol className="mb-8 grid gap-4">{(list as string[]).map((x, i) => <li key={x} className="flex gap-4 border-t-2 border-line pt-4"><span className="display text-2xl text-blue">{i + 1}</span><span className="lead">{x}</span></li>)}</ol><ButtonLink to={to as string}>{l}</ButtonLink></div>))}
    </section>
    <section className="bg-wash"><div className="wrap grid gap-10 py-20 lg:grid-cols-[1fr_1.6fr]"><h2 className="h-section">Good to know</h2><Faqs /></div></section>
  </>
);

export const School = () => (
  <>
    <PageHead tone="green" image="obj-school" title="For Classes 8 to 12" lead="Homework, assignments, practical files and project files, laid out the way your school wants them."><ButtonLink to="/order?for=school" tone="ink">Order school work</ButtonLink></PageHead>
    <section className="wrap grid items-center gap-12 py-20 sm:py-28 lg:grid-cols-2">
      <div><h2 className="h-section">Five classes, one price list</h2><p className="lead mt-4 text-soft">We ask for your class so the work suits your syllabus. It does not change what you pay.</p></div>
      <ul className="flex flex-wrap gap-3 sm:gap-4" aria-label="Classes we serve">{SCHOOL_CLASSES.map((c, i) => <li key={c} className={`display grid size-20 place-items-center rounded-3xl text-4xl sm:size-24 sm:text-5xl ${BOOKS[i]!.bg}`} style={{ boxShadow: `inset 0 -8px 0 ${BOOKS[i]!.edge}`, rotate: `${[-3, 2, -1, 3, -2][i]}deg` }}>{c}</li>)}</ul>
    </section>
    <section className="bg-wash"><div className="wrap py-20"><h2 className="h-section mb-10">What you can order</h2><ServiceRows filter={(s) => s.forSchool} /></div></section>
    <section className="wrap grid gap-10 py-20 lg:grid-cols-2"><h2 className="h-section">Ordering if you are under 18</h2><div className="lead grid gap-4 text-soft"><p>Please ask a parent or guardian before you place an order. The form asks you to confirm that they agree.</p><p>Parents can message us on WhatsApp at any point with questions about an order.</p></div></section>
    <Close title="Send the page your teacher gave you" to="/order?for=school" />
  </>
);

export const College = () => (
  <>
    <PageHead tone="pink" image="obj-college" title="College briefs get a proper read" lead="Share the course, the guidelines and the deadline. We send a quotation with each part priced separately."><ButtonLink to="/order?for=college" tone="ink">Ask for a quotation</ButtonLink></PageHead>
    <section className="wrap py-20 sm:py-28"><h2 className="h-section mb-10 max-w-[16ch]">How a quotation works</h2>
      <ol className="grid gap-8 md:grid-cols-3">{[['You ask', 'Fill in the order form. There is nothing to pay when you submit it.'], ['We price it', 'Your quotation appears on your order page with every line, the total and the date it is valid until.'], ['You decide', 'Accept it and choose how to pay, or decline it and tell us what to change.']].map(([t, b], i) => <li key={t} className="rounded-3xl bg-pink-wash p-7"><p className="display text-5xl text-pink-dark">{i + 1}</p><h3 className="mt-3 text-2xl">{t}</h3><p className="mt-2 text-soft">{b}</p></li>)}</ol></section>
    <section className="bg-wash"><div className="wrap py-20"><h2 className="h-section mb-10">What you can order</h2><ServiceRows filter={(s) => s.forCollege} /></div></section>
    <Close title="Attach the guidelines, we will take it from there" to="/order?for=college" label="Ask for a quotation" />
  </>
);

export function FaqPage() {
  const { data: site } = useSite();
  return <><PageHead tone="marigold" title="Questions, answered" lead="If yours is not here, ask us on WhatsApp." /><section className="wrap max-w-4xl py-16 sm:py-24"><Faqs /><a href={chatLink(site)} target="_blank" rel="noreferrer" className="btn mt-12"><WhatsappLogo size={24} weight="fill" /> Ask on WhatsApp</a></section></>;
}

export function Contact() {
  const { data: site } = useSite();
  const [v, setV] = useState({ name: '', phone: '', message: '', website: '' }), [errors, setErrors] = useState<Record<string, string>>({}), [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle'), [fail, setFail] = useState('');
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => { setV({ ...v, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }); };
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setFail('');
    const r = contactMessageSchema.safeParse(v);
    if (!r.success) { setErrors(Object.fromEntries(r.error.issues.map((i) => [i.path[0], i.message]))); return; }
    setState('busy');
    try { await api('/contact', { body: v }); setState('sent'); } catch (x) { setState('idle'); setErrors((x as ApiError).fields); setFail((x as Error).message); }
  };
  return (
    <>
      <PageHead tone="green" image="obj-plane" title="Talk to a person" lead="WhatsApp is the fastest way to reach us."><a href={chatLink(site)} target="_blank" rel="noreferrer" className="btn btn-ink"><WhatsappLogo size={24} weight="fill" /> {site?.business.phoneDisplay ?? '+91 63672 75051'}</a></PageHead>
      <section className="wrap grid gap-14 py-20 lg:grid-cols-[1fr_1.3fr]">
        <div><h2 className="h-section">Or leave a note</h2><p className="lead mt-4 text-soft">Already ordered? <Link to="/track" viewTransition className="link">Track order</Link> shows your status without waiting for a reply.</p>
          <dl className="mt-8 grid gap-4"><div><dt className="font-bold">Where we are</dt><dd className="text-soft">{site?.business.address ?? 'Jodhpur, Rajasthan'}</dd></div>{site?.business.hours && <div><dt className="font-bold">Hours</dt><dd className="text-soft">{site.business.hours}</dd></div>}{site?.business.email && <div><dt className="font-bold">Email</dt><dd><a className="link" href={`mailto:${site.business.email}`}>{site.business.email}</a></dd></div>}</dl></div>
        {state === 'sent' ? <Notice tone="good" className="self-start"><p className="font-bold">Your note has reached us.</p><p>We will reply on the number you gave.</p></Notice> : (
          <form onSubmit={submit} noValidate className="tile grid gap-5 p-6 sm:p-8">
            <Field label="Your name" error={errors.name}><input className="field" autoComplete="name" value={v.name} onChange={set('name')} /></Field>
            <Field label="Mobile number" error={errors.phone}><input className="field" type="tel" inputMode="tel" autoComplete="tel" value={v.phone} onChange={set('phone')} /></Field>
            <Field label="Message" error={errors.message}><textarea className="field min-h-36" value={v.message} onChange={set('message')} /></Field>
            <div aria-hidden className="absolute -left-[999rem]"><label>Website<input tabIndex={-1} autoComplete="off" value={v.website} onChange={set('website')} /></label></div>
            {fail && <Notice tone="error">{fail}</Notice>}
            <Button type="submit" busy={state === 'busy'} className="justify-self-start">Send note</Button>
          </form>)}
      </section>
    </>
  );
}

export function NotFound() {
  return <PageHead tone="sky" image="obj-plane" title="This page flew off" lead="The link may be old, or the address has a typo."><ButtonLink to="/" tone="ink">Go to the homepage</ButtonLink><ButtonLink to="/track" tone="white">Track an order</ButtonLink></PageHead>;
}
