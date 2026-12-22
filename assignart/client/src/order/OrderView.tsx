import { Check, MapPin, WhatsappLogo } from '@phosphor-icons/react';
import { formatPaise, locationSchema, ORDER_STATUS_LABEL, PAYMENT_METHOD_LABEL, WORK_FORMAT_LABEL, type OrderStatus } from '@assignart/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { StudentOrderView } from '../../../server/src/services/orders.ts';
import { PriceLines } from '../components/Calculator.tsx';
import { Button, Dialog, Loading, LoadError, Notice } from '../components/ui.tsx';
import { Plane } from '../home/Flight.tsx';
import { api, ApiError } from '../lib/api.ts';
import { bytes, dateOnly, dateTime, longDate } from '../lib/dates.ts';
import { gsap, reducedMotion } from '../lib/motion.ts';
import { chatLink, useSite } from '../lib/site.ts';
import { bearer, type Access } from './access.ts';
import { EMPTY_PLACE, type PlaceDraft } from './draft.ts';
import PayPanel from './PayPanel.tsx';
import PlacePicker from './PlacePicker.tsx';

/** What arrives over JSON: dates are strings. */
type Json<T> = T extends Date ? string : T extends (infer U)[] ? Json<U>[] : T extends object ? { [K in keyof T]: Json<T[K]> } : T;
export type OrderData = Json<StudentOrderView>;

const SAYS: Record<OrderStatus, string> = {
  received: 'We have your order and will read the brief next.', under_review: 'We are reading your brief. We may message you with a question.', quotation_sent: 'Your quotation is ready. Accept it to go ahead.', payment_pending: 'Your price is set. Pay to confirm the order.',
  confirmed: 'Your order is confirmed and in our queue.', in_progress: 'Your work is being made.', quality_check: 'The work is done. We are checking every page.', ready: 'Your file is ready.', out_for_delivery: 'Your file is on its way to you.', delivered: 'Your file has been delivered. Read it through before you submit it.', cancelled: 'This order is cancelled.',
};
const flowOf = (o: OrderData): OrderStatus[] => ['received', 'under_review', ...(o.pricingMode === 'quotation' ? ['quotation_sent' as const, 'payment_pending' as const] : []), 'confirmed', 'in_progress', 'quality_check', 'ready', ...(o.deliveryMethod === 'delivery' ? ['out_for_delivery' as const] : []), 'delivered'];

/** The order flies from desk to door; the plane sits at the current step. */
function Route({ o }: { o: OrderData }) {
  const plane = useRef<SVGSVGElement>(null), line = useRef<SVGPathElement>(null);
  const flow = flowOf(o), at = o.status === 'payment_pending' && !flow.includes('payment_pending') ? 1 : flow.indexOf(o.status), done = Math.max(0, at) / (flow.length - 1);
  useEffect(() => {
    const p = line.current!, len = p.getTotalLength(), place = (v: number) => {
      const a = p.getPointAtLength(v * len), b = p.getPointAtLength(Math.min(1, v + 0.01) * len), c = v > 0.985 ? p.getPointAtLength(0.975 * len) : a, d = v > 0.985 ? a : b;
      gsap.set(plane.current, { left: `${a.x / 10}%`, top: `${(a.y / 150) * 100}%`, xPercent: -50, yPercent: -50, rotation: (Math.atan2(d.y - c.y, d.x - c.x) * 180) / Math.PI });
      p.style.strokeDasharray = `${v * len} ${len}`;
    };
    const s = { v: reducedMotion() ? done : 0 };
    place(s.v);
    const t = gsap.to(s, { v: done, duration: reducedMotion() ? 0 : 1.6, delay: 0.25, ease: 'power2.inOut', onUpdate: () => place(s.v) });
    return () => { t.kill(); };
  }, [done]);
  const path = 'M40 118 C 220 20, 330 20, 480 84 S 800 140, 960 34';
  return <div aria-hidden className="relative aspect-[1000/150] w-full"><svg viewBox="0 0 1000 150" className="absolute inset-0 size-full overflow-visible"><path d={path} fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="6" strokeLinecap="round" strokeDasharray="1 18" /><path ref={line} d={path} fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" /></svg><svg ref={plane} viewBox="-30 -30 70 60" className="absolute w-[9%] min-w-12 max-w-24 overflow-visible"><Plane /></svg></div>;
}

function Steps({ o }: { o: OrderData }) {
  const flow = flowOf(o), cancelled = o.status === 'cancelled', now = flow.indexOf(o.status);
  const when = (s: OrderStatus) => [...o.history].reverse().find((h) => h.to === s);
  if (cancelled) return <ol className="grid gap-4">{o.history.map((h, i) => <li key={i} className="flex justify-between gap-4"><span className="font-semibold">{ORDER_STATUS_LABEL[h.to]}{h.note && <span className="block font-normal text-soft">{h.note}</span>}</span><time className="shrink-0 text-soft" dateTime={h.at}>{dateTime(h.at)}</time></li>)}</ol>;
  return (
    <ol>{flow.map((s, i) => {
      const past = i < now || o.status === 'delivered', here = i === now && !past, h = i <= now ? when(s) : undefined;
      return <li key={s} aria-current={here ? 'step' : undefined} className="relative flex gap-4 pb-6 last:pb-0">
        {i < flow.length - 1 && <span aria-hidden className={`absolute left-[1.05rem] top-9 h-[calc(100%-2.25rem)] w-1 rounded-full ${i < now ? 'bg-blue' : 'bg-line'}`} />}
        <span aria-hidden className={`flex size-9 shrink-0 items-center justify-center rounded-xl font-bold ${past ? 'bg-blue text-white' : here ? 'bg-marigold' : 'border-2 border-line text-soft'}`}>{past ? <Check size={20} weight="bold" /> : i + 1}</span>
        <span className="min-w-0 flex-1 pt-1"><span className={`block leading-tight ${here ? 'text-lg font-bold' : past ? 'font-semibold' : 'text-soft'}`}>{s === 'ready' && o.deliveryMethod === 'collection' ? 'Ready to collect' : ORDER_STATUS_LABEL[s]}</span>{h && <span className="text-[0.95rem] text-soft"><time dateTime={h.at}>{dateTime(h.at)}</time>{h.note && <span className="block">{h.note}</span>}</span>}</span>
      </li>;
    })}</ol>
  );
}

function Quotation({ o, access, update }: { o: OrderData; access: Access; update: (o: OrderData) => void }) {
  const { data: site } = useSite();
  const [busy, setBusy] = useState(''), [error, setError] = useState(''), [sure, setSure] = useState(false);
  const q = o.quotation;
  if (o.pricingMode !== 'quotation' || o.status === 'cancelled') return null;
  if (!q || (q.status === 'rejected' && o.totalPaise === null)) return <Notice>{q ? 'You declined the last quotation. Message us if you want a new one.' : 'We are preparing your quotation. It will appear here, and you owe nothing until you accept it.'}</Notice>;
  if (q.status !== 'sent') return null;
  const answer = async (accept: boolean) => { setBusy(accept ? 'yes' : 'no'); setError(''); try { update((await api<{ order: OrderData }>('/my-order/quotation', { headers: bearer(access), body: { quotationId: q.id, accept } })).order); } catch (e) { setError((e as Error).message); } setBusy(''); setSure(false); };
  return (
    <section aria-label="Quotation" className="tile p-5 sm:p-7">
      <h2 className="text-2xl">Your quotation</h2>{q.message && <p className="mt-2 whitespace-pre-wrap">{q.message}</p>}
      <div className="mt-4"><PriceLines b={{ lines: q.lines.map((l) => ({ kind: 'additional', ...l })) } as any} /></div>
      <div className="mt-4 flex items-end justify-between border-t-2 border-dashed border-line pt-4"><span className="font-semibold">Total</span><span className="display text-5xl">{formatPaise(q.totalPaise)}</span></div>
      {q.expired ? <Notice tone="warn" className="mt-4">This quotation ended on {dateOnly(q.validUntil)}. <a className="link" href={chatLink(site, `Hi AssignArt, please send a new quotation for ${o.ref}.`)} target="_blank" rel="noreferrer">Ask for a new one</a></Notice>
        : <><p className="mt-3 text-soft">Valid until {dateOnly(q.validUntil)}.</p><div className="mt-5 flex flex-wrap gap-3"><Button busy={busy === 'yes'} disabled={Boolean(busy)} onClick={() => answer(true)}>Accept {formatPaise(q.totalPaise)}</Button><Button tone="white" disabled={Boolean(busy)} onClick={() => setSure(true)}>Decline</Button></div></>}
      {error && <Notice tone="error" className="mt-4">{error}</Notice>}
      <Dialog open={sure} onClose={() => setSure(false)} title="Decline this quotation?"><p>Your order goes back to review. We can send you a different quotation after that.</p><div className="mt-6 flex flex-wrap gap-3"><Button tone="red" busy={busy === 'no'} onClick={() => answer(false)}>Decline quotation</Button><Button tone="white" onClick={() => setSure(false)}>Keep it</Button></div></Dialog>
    </section>
  );
}

function Address({ o, access, update }: { o: OrderData; access: Access; update: (o: OrderData) => void }) {
  const [open, setOpen] = useState(false), [place, setPlace] = useState<PlaceDraft>(EMPTY_PLACE), [errors, setErrors] = useState<Record<string, string>>({}), [fail, setFail] = useState(''), [busy, setBusy] = useState(false);
  const send = async () => {
    const r = locationSchema.safeParse(place); setFail('');
    if (!r.success) { setErrors(Object.fromEntries(r.error.issues.map((i) => [i.path.join('.'), i.message]))); return; }
    setErrors({}); setBusy(true);
    try { update((await api<{ order: OrderData }>('/my-order/location', { headers: bearer(access), body: r.data })).order); setOpen(false); }
    catch (e) { const f = (e as ApiError).fields ?? {}; setErrors(Object.fromEntries(Object.entries(f).map(([k, v]) => [k.replace(/^location\./, ''), v]))); setFail((e as Error).message); }
    setBusy(false);
  };
  const l = o.location;
  return (
    <section className="tile p-5 sm:p-6"><h2 className="text-xl">{o.deliveryMethod === 'delivery' ? 'Delivery address' : 'Collection'}</h2>
      {o.deliveryMethod === 'delivery' && l ? <div className="mt-2 flex gap-3"><MapPin size={24} weight="fill" className="mt-0.5 shrink-0 text-pink-dark" /><p className="min-w-0 break-words">{l.address}, {l.pincode}{l.landmark && <span className="block text-soft">Near {l.landmark}</span>}{l.instructions && <span className="block text-soft">{l.instructions}</span>}</p></div> : <p className="mt-2 text-soft">You will collect this order. We will message you the place and time.</p>}
      {l?.areaStatus === 'unverified' && o.deliveryMethod === 'delivery' && <p className="mt-2 text-[0.95rem] text-soft">We will confirm by phone that this address is in our area.</p>}
      {o.requestedLocation && <Notice tone="warn" className="mt-4"><strong>New address waiting for approval:</strong> {o.requestedLocation.address}, {o.requestedLocation.pincode}</Notice>}
      {o.canChangeLocation && <button type="button" className="link mt-4 py-1" onClick={() => { setPlace(EMPTY_PLACE); setErrors({}); setFail(''); setOpen(true); }}>{o.deliveryMethod === 'delivery' ? 'Ask to change address' : 'Ask for delivery instead'}</button>}
      <Dialog wide open={open} onClose={() => setOpen(false)} title="New delivery address"><p className="mb-5 text-soft">We check the new address first. Until then, your current choice stays in place.</p><PlacePicker value={place} onChange={setPlace} errors={errors} idPrefix="" />{fail && <Notice tone="error" className="mt-4">{fail}</Notice>}<div className="mt-6"><Button busy={busy} onClick={send}>Send request</Button></div></Dialog>
    </section>
  );
}

const Row = ({ label, children }: { label: string; children: ReactNode }) => <div className="flex justify-between gap-5 py-2"><dt className="shrink-0 text-soft">{label}</dt><dd className="min-w-0 break-words text-right font-medium">{children}</dd></div>;

export function OrderView({ access, onLost, children }: { access: Access; onLost: () => void; children?: (o: OrderData) => ReactNode }) {
  const { data: site } = useSite(), cache = useQueryClient(), key = ['my-order', access.ref];
  const { data: o, error, refetch } = useQuery({ queryKey: key, queryFn: async ({ signal }) => (await api<{ order: OrderData }>('/my-order', { headers: bearer(access), signal })).order, refetchInterval: (q) => (['delivered', 'cancelled'].includes(q.state.data?.status ?? '') ? false : 30_000), refetchOnWindowFocus: true });
  const expired = error instanceof ApiError && error.status === 401;
  useEffect(() => { if (expired) onLost(); }, [expired, onLost]);
  if (error && !o) return <div className="wrap pb-24 pt-36">{!expired && <LoadError error={error} retry={refetch} />}</div>;
  if (!o) return <div className="pt-36"><Loading label="Opening your order" /></div>;
  const update = (v: OrderData) => cache.setQueryData(key, v);
  const tone = o.status === 'delivered' ? 'bg-green' : o.status === 'cancelled' ? 'bg-pink' : 'bg-sky';
  return (
    <>
      <section className={`overflow-hidden ${tone}`}><div className="wrap pb-10 pt-32 sm:pt-36">
        {children?.(o)}
        <p className="font-semibold">Order <span className="num select-all">{o.ref}</span></p>
        <h1 aria-live="polite" className="h-page mt-2">{o.status === 'payment_pending' ? 'Payment pending' : o.status === 'ready' && o.deliveryMethod === 'collection' ? 'Ready to collect' : ORDER_STATUS_LABEL[o.status]}</h1><p className="lead mt-4 max-w-[46ch]">{o.status === 'cancelled' ? [...o.history].reverse().find((h) => h.to === 'cancelled')?.note || SAYS.cancelled : o.status === 'ready' && o.deliveryMethod === 'collection' ? 'Your file is ready. We will message you where to collect it.' : SAYS[o.status]}</p>
        {o.status !== 'cancelled' && <div className="mt-6"><Route o={o} /></div>}
      </div></section>
      <div className="bg-wash"><div className="wrap grid items-start gap-6 pb-24 pt-10 lg:grid-cols-[1fr_22rem] lg:gap-8">
        <div className="grid min-w-0 gap-6">
          {o.status === 'cancelled' && o.paidPaise > 0 && <Notice tone="warn">You paid {formatPaise(o.paidPaise)} for this order. Message us about your refund. <a className="link" href="/refunds">Refund policy</a></Notice>}
          <Quotation o={o} access={access} update={update} /><PayPanel key={`${o.paymentMethod}-${o.paymentState}-${o.paidPaise}`} o={o} access={access} update={update} />
          <section className="tile p-5 sm:p-7"><h2 className="mb-6 text-2xl">Progress</h2><Steps o={o} /></section>
          {o.payments.length > 0 && <section className="tile p-5 sm:p-7"><h2 className="text-2xl">Payments</h2><ul className="mt-3 divide-y divide-line">{o.payments.map((p, i) => <li key={i} className="flex justify-between gap-4 py-3"><span className="min-w-0"><span className="font-semibold">{PAYMENT_METHOD_LABEL[p.method]}</span><span className="block break-words text-[0.95rem] text-soft">{{ pending_verification: 'Being checked', pending_collection: 'To pay on delivery', paid: 'Received', rejected: 'Not matched', failed: 'Failed', created: 'Started' }[p.status]}{p.reference && `, ${p.reference}`}, {dateTime(p.at)}</span></span><span className="num font-bold">{formatPaise(p.amountPaise)}</span></li>)}</ul></section>}
        </div>
        <div className="grid gap-6">
          <section className="tile p-5 sm:p-6"><h2 className="text-xl">{o.workTitle}</h2><dl className="mt-3 divide-y divide-line"><Row label="Service">{o.serviceName}</Row><Row label="Subject">{o.subject}</Row>{o.classLevel ? <Row label="Class">{o.classLevel}</Row> : o.course && <Row label="Course">{o.course}, {o.semester}</Row>}<Row label="Work type">{WORK_FORMAT_LABEL[o.workFormat]}</Row><Row label="Pages">{o.pages}{o.quantity > 1 && ` × ${o.quantity}`}</Row><Row label="Deadline">{longDate(o.deadline)}</Row></dl>
            {o.files.length > 0 && <div className="mt-3 border-t border-line pt-3"><h3 className="mb-1 text-base font-semibold tracking-normal">Your files</h3><ul>{o.files.map((f, i) => <li key={i} className="flex justify-between gap-4 text-[0.95rem]"><span className="truncate">{f.name}</span><span className="num shrink-0 text-soft">{bytes(f.size)}</span></li>)}</ul></div>}
            {o.priceBreakdown && <div className="mt-4 border-t-2 border-dashed border-line pt-4"><PriceLines b={o.priceBreakdown} /><p className="mt-2 flex justify-between font-bold"><span>Total</span><span className="num">{formatPaise(o.totalPaise!)}</span></p></div>}</section>
          <Address o={o} access={access} update={update} />
          <a className="btn btn-white" href={chatLink(site, `Hi AssignArt, I have a question about order ${o.ref}.`)} target="_blank" rel="noreferrer"><WhatsappLogo size={24} weight="fill" className="text-[#17a35c]" />Ask about this order</a>
        </div>
      </div></div>
    </>
  );
}
