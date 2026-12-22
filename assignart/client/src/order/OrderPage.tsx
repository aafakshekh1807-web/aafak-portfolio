import { ArrowLeft, ArrowRight, Backpack, BookOpen, CreditCard, Flask, FolderOpen, GraduationCap, Money, NotePencil, PencilLine, QrCode, Sparkle, Storefront, Truck, type Icon } from '@phosphor-icons/react';
import { useQuery } from '@tanstack/react-query';
import { formatPaise, PAYMENT_METHOD_LABEL, SCHOOL_CLASSES, WORK_FORMAT_LABEL, WORK_FORMATS, type PaymentMethod, type PriceBreakdown } from '@assignart/shared';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { PriceLines } from '../components/Calculator.tsx';
import { Button, Choice, Field, FieldError, Group, Loading, LoadError, Notice } from '../components/ui.tsx';
import { api, ApiError } from '../lib/api.ts';
import { dateTime, istToIso, longDate, toIstLocal } from '../lib/dates.ts';
import { chatLink, useSite, type Site } from '../lib/site.ts';
import { setAccess } from './access.ts';
import { clearDraft, findErrors, loadDraft, saveDraft, toPayload, type Draft } from './draft.ts';
import PlacePicker from './PlacePicker.tsx';
import Uploader from './Uploader.tsx';

type StepId = 'who' | 'service' | 'academic' | 'work' | 'files' | 'contact' | 'delivery' | 'price' | 'payment' | 'review';
const STEPS: { id: StepId; name: string; title: string; owns: string[] }[] = [
  { id: 'who', name: 'Student', title: 'Is this for school or college?', owns: ['academic.audience'] },
  { id: 'service', name: 'Service', title: 'What do you need?', owns: ['work.serviceId'] },
  { id: 'academic', name: 'Subject', title: 'Tell us about the subject', owns: ['academic.', 'work.subject', 'work.workFormat', 'work.deadline'] },
  { id: 'work', name: 'Work', title: 'What should we make?', owns: ['work.'] },
  { id: 'files', name: 'Files', title: 'Add your question paper or notes', owns: ['files'] },
  { id: 'contact', name: 'Contact', title: 'How do we reach you?', owns: ['contact.'] },
  { id: 'delivery', name: 'Delivery', title: 'Where should it go?', owns: ['deliveryMethod', 'location.'] },
  { id: 'price', name: 'Price', title: 'Here is the price', owns: [] },
  { id: 'payment', name: 'Payment', title: 'How would you like to pay?', owns: ['paymentMethod'] },
  { id: 'review', name: 'Review', title: 'Check everything once', owns: [] },
];
const stepOf = (path: string): StepId => STEPS.find((s) => s.owns.includes(path) || (s.id !== 'work' && s.owns.some((o) => o.endsWith('.') && path.startsWith(o))))?.id ?? 'work';
const SERVICE_ICON: Record<string, Icon> = { assignment: PencilLine, homework: NotePencil, 'practical-file': Flask, 'project-file': FolderOpen, 'project-report': BookOpen };
const PAY: Record<PaymentMethod, [Icon, string]> = { razorpay: [CreditCard, 'UPI, Google Pay, PhonePe and cards, right after you order'], upi: [QrCode, 'Scan a QR code, then send us the reference to check'], cod: [Money, 'Pay when your file reaches you'] };

function useQuote(d: Draft, on: boolean) {
  const iso = istToIso(d.deadline), pages = Number(d.pages), quantity = Number(d.quantity);
  const ready = on && Boolean(d.audience && d.serviceId && iso) && Number.isInteger(pages) && pages > 0 && Number.isInteger(quantity) && quantity > 0;
  return useQuery({
    queryKey: ['estimate', d.audience, d.serviceId, pages, quantity, iso, d.materialBy, d.chargeIds, d.deliveryMethod], enabled: ready, staleTime: 30_000,
    queryFn: ({ signal }) => api<{ mode: 'per_page' | 'quotation'; breakdown: PriceBreakdown | null; isSample: boolean }>('/pricing/estimate', { signal, body: { serviceId: d.serviceId, audience: d.audience, pages, quantity, deadline: iso, materialBy: d.materialBy || 'student', chargeIds: d.chargeIds, deliveryMethod: d.deliveryMethod || 'delivery' } }),
  });
}

/** Running summary beside the form, like a slip being filled in. */
function Slip({ d, site, total, quoted }: { d: Draft; site: Site; total: number | null; quoted: boolean }) {
  const s = site.services.find((x) => x.id === d.serviceId);
  const rows: [string, string | false][] = [
    ['For', d.audience === 'school' ? (d.classLevel ? `Class ${d.classLevel}` : 'School') : d.audience === 'college' && (d.course || 'College')], ['Service', s?.name ?? ''], ['Subject', d.subject], ['Title', d.workTitle],
    ['Pages', d.pages && (Number(d.quantity) > 1 ? `${d.pages} × ${d.quantity} copies` : d.pages)], ['Deadline', istToIso(d.deadline) && dateTime(istToIso(d.deadline))], ['Files', d.files.length > 0 && String(d.files.length)], ['Delivery', d.deliveryMethod === 'collection' ? 'You collect it' : d.place.pincode && `To ${d.place.pincode}`],
  ];
  const shown = rows.filter((r): r is [string, string] => Boolean(r[1]));
  return (
    <aside aria-label="Order summary" className="sticky top-28 hidden self-start lg:block">
      <div className="rounded-3xl bg-white p-6 shadow-[0_18px_40px_rgb(11_27_77/0.13)]" style={{ backgroundImage: 'repeating-linear-gradient(transparent 0 35px, #dfeaff 35px 37px)', backgroundPosition: '0 26px' }}>
        <h2 className="text-xl">Your order so far</h2>
        <dl className="mt-3">{shown.map(([k, v]) => <div key={k} className="pop flex h-[37px] items-center justify-between gap-5"><dt className="text-soft">{k}</dt><dd className="truncate font-semibold">{v}</dd></div>)}</dl>
        {shown.length === 0 && <p className="flex h-[37px] items-center text-soft">Your answers will show up here.</p>}
        {(total !== null || quoted) && <div className="-mx-6 mt-1 flex h-16 items-center justify-between bg-white px-6 pt-3"><span className="font-semibold">Total</span><span className={quoted ? 'font-bold' : 'display text-3xl'}>{quoted ? 'By quotation' : formatPaise(total!)}</span></div>}
      </div>
    </aside>
  );
}

const Row = ({ label, children }: { label: string; children: ReactNode }) => <div className="grid gap-0.5 py-2 sm:grid-cols-[10rem_1fr] sm:gap-4"><dt className="text-soft">{label}</dt><dd className="min-w-0 break-words font-medium">{children}</dd></div>;

export default function OrderPage() {
  const { data: site, error: siteError, refetch } = useSite();
  const [params, setParams] = useSearchParams(), navigate = useNavigate();
  const [d, setD] = useState<Draft>(loadDraft), [errors, setErrors] = useState<Record<string, string>>({}), [fail, setFail] = useState<{ code: string; message: string } | null>(null), [busy, setBusy] = useState(false), [uploading, setUploading] = useState(false), [area, setArea] = useState<{ status: string; distanceKm: number | null } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null), moved = useRef(false);
  const set = useCallback((p: Partial<Draft>) => { setD((x) => ({ ...x, ...p })); setFail(null); }, []);
  useEffect(() => saveDraft(d), [d]);

  // Links such as /order?service=homework&pages=20 or /order?for=college fill in the first answers.
  useEffect(() => {
    if (!site || !params.size) return;
    const s = site.services.find((x) => x.slug === params.get('service')), who = params.get('for'), pages = Number(params.get('pages'));
    setD((x) => {
      const audience = who === 'school' || who === 'college' ? who : params.has('pages') ? 'school' : x.audience;
      return { ...x, audience, ...(s ? { serviceId: s.id, chargeIds: [] } : {}), ...(pages > 0 && pages <= 1000 ? { pages: String(pages) } : {}), step: audience ? (s || (x.serviceId && who) ? 2 : 1) : 0 };
    });
    setParams({}, { replace: true });
  }, [site, params, setParams]);

  const service = site?.services.find((s) => s.id === d.serviceId);
  const quoted = d.audience === 'college' || service?.schoolMode === 'quotation';
  const flow = useMemo(() => STEPS.filter((s) => !(quoted && s.id === 'payment')), [quoted]);
  const index = Math.min(d.step, flow.length - 1), step = flow[index]!;
  const quote = useQuote(d, !quoted), total = quoted ? null : quote.data?.breakdown?.totalPaise ?? null;

  useEffect(() => { if (!moved.current) return; scrollTo({ top: 0 }); heading.current?.focus({ preventScroll: true }); }, [index]);
  const go = (to: number) => { moved.current = true; setErrors({}); setFail(null); set({ step: Math.max(0, Math.min(flow.length - 1, to)) }); };
  const showFirstError = () => requestAnimationFrame(() => { const el = document.querySelector<HTMLElement>('[aria-invalid="true"], [data-error]'); el?.focus({ preventScroll: true }); el?.scrollIntoView({ block: 'center' }); });

  const next = async (draft: Draft = d) => {
    const all = findErrors(draft), mine = Object.fromEntries(Object.entries(all).filter(([k]) => stepOf(k) === step.id));
    if (step.id === 'academic' && !mine['work.deadline'] && Date.parse(istToIso(draft.deadline)) < Date.now() + site!.business.minimumNoticeHours * 3_600_000) mine['work.deadline'] = `Pick a time at least ${site!.business.minimumNoticeHours} hours from now`;
    if (step.id === 'payment' && !(draft.paymentMethod && site!.payments.methods.includes(draft.paymentMethod))) mine.paymentMethod = 'Choose how you want to pay';
    setErrors(mine);
    if (Object.keys(mine).length) { showFirstError(); return; }
    if (step.id === 'delivery') {
      setArea(null);
      if (draft.deliveryMethod === 'delivery') {
        setBusy(true);
        try { setArea(await api('/location/check', { body: draft.place })); }
        catch (e) { const x = e as ApiError; setErrors(x.fields); setFail({ code: x.code, message: x.message }); setBusy(false); return; }
        setBusy(false);
      }
    }
    go(index + 1);
  };

  const submit = async () => {
    const all = findErrors(d), first = flow.findIndex((s) => Object.keys(all).some((k) => stepOf(k) === s.id));
    if (first >= 0) { go(first); setErrors(all); showFirstError(); return; }
    setBusy(true); setFail(null);
    try {
      const r = await api<{ ref: string; accessToken: string }>('/orders', { body: toPayload(d, total) });
      setAccess({ ref: r.ref, token: r.accessToken }); clearDraft();
      navigate(`/order/confirmed/${r.ref}`, { replace: true, viewTransition: true });
    } catch (e) {
      const x = e as ApiError; setBusy(false);
      if (x.code === 'PRICE_CHANGED') { await quote.refetch(); go(flow.findIndex((s) => s.id === 'price')); }
      const bad = Object.keys(x.fields ?? {}), at = flow.findIndex((s) => bad.some((k) => stepOf(k) === s.id));
      if (at >= 0) { go(at); setErrors(x.fields); showFirstError(); }
      setFail({ code: x.code ?? '', message: x.message });
    }
  };

  if (siteError) return <div className="wrap pb-24 pt-36"><LoadError error={siteError} retry={refetch} /></div>;
  if (!site) return <div className="pt-36"><Loading label="Opening the order form" /></div>;
  if (!site.business.acceptingOrders) return <div className="wrap max-w-2xl pb-28 pt-40"><h1 className="h-section">We are not taking new orders right now</h1><p className="lead mt-4 text-soft">Message us and we will tell you when we are open again.</p><a className="btn mt-8" href={chatLink(site)} target="_blank" rel="noreferrer">Message on WhatsApp</a></div>;

  const text = (k: keyof Draft) => ({ value: d[k] as string, onChange: (e: { target: { value: string } }) => set({ [k]: e.target.value }) });
  const services = site.services.filter((s) => (d.audience === 'college' ? s.forCollege : s.forSchool));
  const options = service?.charges.filter((c) => c.optional && (c.kind === 'additional' || c.kind === 'complexity')) ?? [];
  const inDays = (n: number) => toIstLocal(new Date(Date.now() + n * 86_400_000)).slice(0, 10) + 'T18:00';

  const body: Record<StepId, () => ReactNode> = {
    who: () => (
      <Group legend={<span className="sr-only">Student type</span>} error={errors['academic.audience']}>
        <div className="grid gap-4 sm:grid-cols-2">{([['school', 'School', 'Classes 8 to 12. See the price straight away.', Backpack], ['college', 'College', 'Any course. We send you a quotation.', GraduationCap]] as const).map(([v, t, x, I]) => (
          <Choice key={v} name="audience" value={v} checked={d.audience === v} className="!flex-col !items-start !p-6" icon={<I size={64} weight="fill" className={v === 'school' ? 'text-green-dark' : 'text-pink-dark'} />} title={<span className="display text-3xl">{t}</span>} detail={x}
            onChange={() => { const keep = site.services.find((s) => s.id === d.serviceId), ok = keep && (v === 'college' ? keep.forCollege : keep.forSchool); set({ audience: v, ...(ok ? {} : { serviceId: '', chargeIds: [] }) }); }} />))}</div>
      </Group>),
    service: () => (
      <Group legend={<span className="sr-only">Service</span>} error={errors['work.serviceId']}>
        <div className="grid gap-3.5 sm:grid-cols-2">{services.map((s) => { const I = SERVICE_ICON[s.slug] ?? Sparkle; return <Choice key={s.id} name="service" value={s.id} checked={d.serviceId === s.id} onChange={() => set({ serviceId: s.id, chargeIds: [] })} icon={<I size={38} weight="fill" className="shrink-0 text-blue" />} title={<span className="text-lg">{s.name}</span>} detail={d.audience === 'college' || s.schoolMode === 'quotation' ? 'By quotation' : `${formatPaise(s.ratePaise)} a page${s.isSample ? ' (sample rate)' : ''}`} />; })}</div>
      </Group>),
    academic: () => (
      <div className="grid gap-6">
        {d.audience === 'school' ? (
          <Group legend="Class" hint="So the work suits your syllabus. It does not change the price." error={errors['academic.classLevel']}><div className="grid grid-cols-5 gap-2 sm:gap-3">{SCHOOL_CLASSES.map((c) => <label key={c} className="choice !justify-center !px-0"><input type="radio" name="class" value={c} checked={d.classLevel === String(c)} onChange={() => set({ classLevel: String(c) })} /><span className="display text-2xl">{c}</span></label>)}</div></Group>
        ) : (<><Field label="College name" error={errors['academic.collegeName']}><input className="field" autoComplete="organization" {...text('collegeName')} /></Field>
          <div className="grid gap-6 sm:grid-cols-2"><Field label="Course" error={errors['academic.course']}><input className="field" placeholder="For example, BCA" {...text('course')} /></Field><Field label="Semester or year" error={errors['academic.semester']}><input className="field" placeholder="For example, Semester 3" {...text('semester')} /></Field></div></>)}
        <Field label="Subject" error={errors['work.subject']}><input className="field" placeholder="For example, Physics" {...text('subject')} /></Field>
        <Group legend="Work type" error={errors['work.workFormat']}><div className="grid gap-3 sm:grid-cols-2">{WORK_FORMATS.map((f) => <Choice key={f} name="format" value={f} checked={d.workFormat === f} onChange={() => set({ workFormat: f })} title={WORK_FORMAT_LABEL[f]} />)}</div></Group>
        <div><Field label="When do you need it?" hint={`At least ${site.business.minimumNoticeHours} hours from now, Indian time.`} error={errors['work.deadline']}><input className="field" type="datetime-local" min={toIstLocal(new Date(Date.now() + site.business.minimumNoticeHours * 3_600_000))} {...text('deadline')} /></Field>
          <div className="mt-3 flex flex-wrap gap-2">{([[3, 'In 3 days'], [7, 'In a week'], [14, 'In 2 weeks']] as const).map(([n, l]) => <button key={n} type="button" aria-pressed={d.deadline === inDays(n)} onClick={() => set({ deadline: inDays(n) })} className={`min-h-11 rounded-xl border-2 px-4 font-semibold ${d.deadline === inDays(n) ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-ink'}`}>{l}</button>)}</div></div>
      </div>),
    work: () => (
      <div className="grid gap-6">
        <Field label="Title" error={errors['work.workTitle']}><input className="field" placeholder="For example, Refraction of light through a prism" {...text('workTitle')} /></Field>
        <Field label="What is the work about?" hint="Questions, topics, sections or the format your teacher asked for." error={errors['work.workDescription']}><textarea className="field min-h-32" {...text('workDescription')} /></Field>
        <div className="grid gap-6 sm:grid-cols-2">
          <Field label="Pages" hint={!quoted && service && service.minPages > 1 ? `The minimum charge is for ${service.minPages} pages.` : 'Your best estimate is fine.'} error={errors['work.pages']}><input className="field num" type="number" inputMode="numeric" min={1} max={1000} {...text('pages')} /></Field>
          <Field label="Copies" error={errors['work.quantity']}><input className="field num" type="number" inputMode="numeric" min={1} max={50} {...text('quantity')} /></Field>
        </div>
        <Group legend="Sheets and materials" error={errors['work.materialBy']}><div className="grid gap-3 sm:grid-cols-2"><Choice name="material" value="student" checked={d.materialBy === 'student'} onChange={() => set({ materialBy: 'student' })} title="I will give them" detail="No material charge" /><Choice name="material" value="assignart" checked={d.materialBy === 'assignart'} onChange={() => set({ materialBy: 'assignart' })} title="AssignArt brings them" detail={quoted ? 'Added to your quotation' : 'Any charge shows in the price'} /></div></Group>
        {!quoted && options.length > 0 && <Group legend="Extras" optional><div className="grid gap-3 sm:grid-cols-2">{options.map((c) => <Choice key={c.id} type="checkbox" name="extras" value={c.id} checked={d.chargeIds.includes(c.id)}
          onChange={() => { const others = c.kind === 'complexity' ? options.filter((o) => o.kind === 'complexity' && o.id !== c.id).map((o) => o.id) : []; set({ chargeIds: d.chargeIds.includes(c.id) ? d.chargeIds.filter((x) => x !== c.id) : [...d.chargeIds.filter((x) => !others.includes(x)), c.id] }); }}
          title={c.label} detail={`+ ${c.amountType === 'percent' ? `${c.amount / 100}%` : c.amountType === 'per_page' ? `${formatPaise(c.amount)} a page` : formatPaise(c.amount)}`} />)}</div></Group>}
        <Field label="Special instructions" optional error={errors['work.specialInstructions']}><textarea className="field" rows={2} placeholder="Ink colour, margins, cover page, name to write" {...text('specialInstructions')} /></Field>
        <Field label="Anything else we should know?" optional error={errors['work.additionalRequirements']}><textarea className="field" rows={2} {...text('additionalRequirements')} /></Field>
      </div>),
    files: () => <div className="grid gap-4"><p className="text-soft">This step is optional, but a clear photo of the question paper helps us get it right first time.</p><Uploader files={d.files} onChange={(u) => setD((x) => ({ ...x, files: u(x.files) }))} onBusy={setUploading} /></div>,
    contact: () => (
      <div className="grid gap-6">
        <Field label="Student name" error={errors['contact.name']}><input className="field" autoComplete="name" {...text('name')} /></Field>
        <Field label="Mobile number" hint="You will need this number to open your order later." error={errors['contact.phone']}><input className="field num" type="tel" inputMode="tel" autoComplete="tel" {...text('phone')} /></Field>
        <div><label className="flex items-center gap-3 py-1"><input type="checkbox" className="size-5 accent-blue" checked={d.sameWhatsapp} onChange={(e) => set({ sameWhatsapp: e.target.checked })} />This number is also on WhatsApp</label>
          {!d.sameWhatsapp && <Field className="mt-4" label="WhatsApp number" error={errors['contact.whatsapp']}><input className="field num" type="tel" inputMode="tel" {...text('whatsapp')} /></Field>}</div>
        <Field label="Email" optional error={errors['contact.email']}><input className="field" type="email" autoComplete="email" {...text('email')} /></Field>
        <div className="tile p-4"><label className="flex items-start gap-3"><input type="checkbox" className="mt-1 size-5 shrink-0 accent-blue" checked={d.consent} aria-invalid={errors['contact.consent'] ? true : undefined} onChange={(e) => set({ consent: e.target.checked })} /><span>I am 18 or older, or my parent or guardian agrees to this order and to sharing these details. I accept the <a className="link" href="/terms" target="_blank">terms</a> and <a className="link" href="/privacy" target="_blank">privacy policy</a>.</span></label><FieldError>{errors['contact.consent']}</FieldError></div>
      </div>),
    delivery: () => (
      <div className="grid gap-7">
        <Group legend={<span className="sr-only">Delivery or collection</span>} error={errors.deliveryMethod}><div className="grid gap-3.5 sm:grid-cols-2">
          <Choice name="delivery" value="delivery" checked={d.deliveryMethod === 'delivery'} onChange={() => set({ deliveryMethod: 'delivery' })} icon={<Truck size={40} weight="fill" className="shrink-0 text-blue" />} title="Deliver it" detail={`Within ${site.serviceArea.radiusKm} km of ${site.serviceArea.label.split(',')[0]}${site.business.deliveryFeePaise ? `, ${formatPaise(site.business.deliveryFeePaise)}` : ''}`} />
          <Choice name="delivery" value="collection" checked={d.deliveryMethod === 'collection'} onChange={() => set({ deliveryMethod: 'collection' })} icon={<Storefront size={40} weight="fill" className="shrink-0 text-blue" />} title="I will collect it" detail="We will tell you where and when" /></div></Group>
        {d.deliveryMethod === 'delivery' && <PlacePicker value={d.place} onChange={(place) => set({ place })} errors={errors} />}
      </div>),
    price: () => quoted ? (
      <div className="grid gap-5"><p className="lead">We will read your brief and send a quotation to your order page. You owe nothing until you accept it.</p><Notice>Keep your order ID safe. With it and your mobile number you can open the quotation, accept it or decline it.</Notice></div>
    ) : quote.isError ? <LoadError error={quote.error} retry={quote.refetch} /> : !quote.data?.breakdown ? <Loading label="Working out the price" /> : (
      <div className="grid gap-5"><div className="tile p-6"><PriceLines b={quote.data.breakdown} /><div className="mt-4 flex items-end justify-between border-t-2 border-dashed border-line pt-4"><span className="font-semibold">Total</span><span className="display text-5xl">{formatPaise(quote.data.breakdown.totalPaise)}</span></div></div>
        {service!.minPages > Number(d.pages) && <Notice>You asked for {d.pages} {d.pages === '1' ? 'page' : 'pages'}. {service!.name} has a minimum charge of {service!.minPages} pages.</Notice>}
        {quote.data.isSample && <Notice tone="warn"><strong>This uses a sample rate.</strong> AssignArt has not set its final prices yet.</Notice>}
        {area?.status === 'unverified' && <Notice>We will confirm by phone that your address is inside our delivery area.</Notice>}</div>),
    payment: () => (
      <div className="grid gap-4"><Group legend={<span className="sr-only">Payment method</span>} error={errors.paymentMethod}>
        {site.payments.methods.length === 0 ? <Notice tone="warn">No payment method is available right now. Please <a className="link" href={chatLink(site)} target="_blank" rel="noreferrer">message us</a>.</Notice>
          : <div className="grid gap-3.5">{site.payments.methods.map((m) => { const [I, x] = PAY[m]; return <Choice key={m} name="payment" value={m} checked={d.paymentMethod === m} onChange={() => set({ paymentMethod: m })} icon={<I size={40} weight="fill" className="shrink-0 text-blue" />} title={<span className="text-lg">{PAYMENT_METHOD_LABEL[m]}</span>} detail={x} />; })}</div>}</Group>
        {site.payments.advancePercent && total !== null && (d.paymentMethod !== 'cod' || site.payments.advanceRequiredForCod) && <Notice>An advance of {site.payments.advancePercent}% confirms your order: {formatPaise(Math.ceil((total * site.payments.advancePercent) / 100))} of {formatPaise(total)}.</Notice>}</div>),
    review: () => {
      const sections: [string, StepId, ReactNode][] = [
        ['Student', 'contact', <><Row label="Name">{d.name}</Row><Row label="Mobile">{d.phone}</Row>{!d.sameWhatsapp && <Row label="WhatsApp">{d.whatsapp}</Row>}{d.email && <Row label="Email">{d.email}</Row>}</>],
        ['Subject and deadline', 'academic', <>{d.audience === 'school' ? <Row label="Class">{d.classLevel}</Row> : <><Row label="College">{d.collegeName}</Row><Row label="Course">{d.course}, {d.semester}</Row></>}<Row label="Subject">{d.subject}</Row>{d.workFormat && <Row label="Work type">{WORK_FORMAT_LABEL[d.workFormat]}</Row>}<Row label="Deadline">{istToIso(d.deadline) && longDate(istToIso(d.deadline))}</Row></>],
        ['Work', 'work', <><Row label="Service">{service?.name}</Row><Row label="Title">{d.workTitle}</Row><Row label="Description"><span className="whitespace-pre-wrap">{d.workDescription}</span></Row><Row label="Pages">{d.pages}{Number(d.quantity) > 1 && `, ${d.quantity} copies`}</Row><Row label="Materials">{d.materialBy === 'assignart' ? 'AssignArt brings them' : 'You give them'}</Row>{d.specialInstructions && <Row label="Instructions">{d.specialInstructions}</Row>}{d.additionalRequirements && <Row label="Also">{d.additionalRequirements}</Row>}</>],
        ['Files', 'files', <Row label="Attached">{d.files.length ? d.files.map((f) => <span key={f.id} className="block">{f.name}</span>) : 'None'}</Row>],
        ['Delivery', 'delivery', d.deliveryMethod === 'delivery' ? <><Row label="Address">{d.place.address}, {d.place.pincode}</Row>{d.place.landmark && <Row label="Landmark">{d.place.landmark}</Row>}{area?.distanceKm != null && <Row label="Service area">Inside, about {area.distanceKm} km from the centre</Row>}{d.place.instructions && <Row label="Instructions">{d.place.instructions}</Row>}</> : <Row label="Method">You will collect it</Row>],
      ];
      return (
        <div className="grid gap-4">
          {sections.map(([t, id, c]) => <section key={t} className="tile px-5 py-4 sm:px-6"><div className="flex items-center justify-between"><h3 className="text-xl">{t}</h3><button type="button" className="link py-1" aria-label={`Change ${t.toLowerCase()}`} onClick={() => go(flow.findIndex((s) => s.id === id))}>Change</button></div><dl className="mt-1 divide-y divide-line">{c}</dl></section>)}
          <section className="rounded-3xl bg-ink p-6 text-white"><h3 className="text-xl">{quoted ? 'Price by quotation' : 'Price and payment'}</h3>
            {quoted ? <p className="mt-2 text-pale">Nothing to pay now. We will send you a quotation first.</p> : quote.data?.breakdown ? <div className="mt-3 [&_.text-soft]:text-pale"><PriceLines b={quote.data.breakdown} /><div className="mt-3 flex items-end justify-between border-t border-white/25 pt-3"><span>{d.paymentMethod && PAYMENT_METHOD_LABEL[d.paymentMethod]}</span><span className="display text-4xl">{formatPaise(quote.data.breakdown.totalPaise)}</span></div></div> : quote.isError ? <div className="mt-3 text-ink"><LoadError error={quote.error} retry={quote.refetch} /></div> : <p className="mt-2">Working out the price</p>}</section>
        </div>);
    },
  };

  const last = step.id === 'review';
  return (
    <div className="min-h-svh bg-wash">
      <div className="wrap grid gap-10 pb-28 pt-28 lg:grid-cols-[1fr_21rem] lg:gap-14">
        <form noValidate className="min-w-0" onSubmit={(e) => { e.preventDefault(); if (busy || uploading) return; void (last ? submit() : next()); }}>
          <nav aria-label="Order progress"><p className="mb-2 font-semibold text-soft">Step {index + 1} of {flow.length}: {step.name}</p>
            <ol className="flex gap-1.5">{flow.map((s, i) => <li key={s.id} className="flex-1"><button type="button" disabled={i >= index} onClick={() => go(i)} aria-label={`${s.name}${i < index ? ', done, go back' : i === index ? ', current step' : ''}`} aria-current={i === index ? 'step' : undefined} className="group block w-full py-2 disabled:cursor-default"><span className={`block h-3 rounded-md transition-colors duration-300 ${i < index ? 'bg-blue group-hover:bg-blue-dark' : i === index ? 'bg-marigold' : 'bg-line'}`} /></button></li>)}</ol></nav>
          <div key={step.id} className="pop mt-6"><h1 ref={heading} tabIndex={-1} className="h-section mb-8 outline-none">{step.id === 'price' && quoted ? 'We will price this for you' : step.title}</h1>{body[step.id]()}</div>
          {fail && <Notice tone="error" className="mt-6"><p>{fail.message}</p>{['OUTSIDE_AREA', 'INTERNAL', 'ORDERS_PAUSED'].includes(fail.code) && <a className="link" href={chatLink(site)} target="_blank" rel="noreferrer">Ask us on WhatsApp</a>}{fail.code === 'OUTSIDE_AREA' && <button type="button" className="link ml-4" onClick={() => { set({ deliveryMethod: 'collection' }); setErrors({}); }}>Collect it instead</button>}</Notice>}
          <div className="mt-9 flex flex-wrap items-center gap-4">
            {index > 0 && <Button tone="white" onClick={() => go(index - 1)}><ArrowLeft size={20} weight="bold" />Back</Button>}
            <Button type="submit" busy={busy || uploading} disabled={(step.id === 'price' || last) && !quoted && !quote.data?.breakdown}>{uploading ? 'Uploading' : last ? (quoted ? 'Send for quotation' : 'Place order') : 'Continue'}{!last && !uploading && <ArrowRight size={20} weight="bold" />}</Button>
          </div>
        </form>
        <Slip d={d} site={site} total={total} quoted={Boolean(quoted && d.serviceId)} />
      </div>
    </div>
  );
}
