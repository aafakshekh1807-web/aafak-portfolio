import { DownloadSimple, MapPin, Phone, WhatsappLogo } from '@phosphor-icons/react';
import { formatPaise, ORDER_STATUS_LABEL, ORDER_STATUSES, PAYMENT_METHOD_LABEL, PAYMENT_STATE_LABEL, PAYMENT_STATES, quotationSchema, STATUS_TRANSITIONS, WORK_FORMAT_LABEL, type OrderStatus } from '@assignart/shared';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { PriceLines } from '../components/Calculator.tsx';
import { Button, Dialog, Field, Notice } from '../components/ui.tsx';
import { bytes, dateOnly, dateTime, istToIso, longDate, toIstLocal } from '../lib/dates.ts';
import { Empty, Load, Page, Pager, Panel, PayBadge, RECORD_LABEL, Rupees, SearchBox, Select, StatusBadge, Table, useFilters, useGet, useSend, zodErrors } from './kit.tsx';

export function OrderList({ quotes }: { quotes?: boolean }) {
  const f = useFilters(), page = Number(f.get('page')) || 1, go = useNavigate();
  const qs = new URLSearchParams([['q', f.get('q')], ['status', f.get('status')], ['payment', f.get('payment')], ['audience', f.get('audience')], ['quote', quotes ? '1' : ''], ['page', String(page)]].filter(([, v]) => v) as [string, string][]);
  const q = useGet(`/orders?${qs}`);
  const filtered = ['q', 'status', 'payment', 'audience'].some((k) => f.get(k));
  return (
    <Page title={quotes ? 'Quotations' : 'Orders'} lead={quotes ? 'College orders and other work that needs a price from you. Open one to send its quotation.' : undefined} actions={!quotes && <a className="btn btn-white btn-sm" href="/api/admin/export/orders"><DownloadSimple size={20} weight="bold" />Export CSV</a>}>
      <div className="mb-4 flex flex-wrap gap-2.5">
        <SearchBox label="ID, name, mobile or title" value={f.get('q')} onChange={(v) => f.set('q', v)} />
        <Select label="Status" value={f.get('status')} onChange={(v) => f.set('status', v)} options={[['', 'Any status'], ...ORDER_STATUSES.map((s) => [s, ORDER_STATUS_LABEL[s]] as const)]} />
        <Select label="Payment" value={f.get('payment')} onChange={(v) => f.set('payment', v)} options={[['', 'Any payment'], ...PAYMENT_STATES.map((s) => [s, PAYMENT_STATE_LABEL[s]] as const)]} />
        <Select label="Student type" value={f.get('audience')} onChange={(v) => f.set('audience', v)} options={[['', 'School and college'], ['school', 'School'], ['college', 'College']]} />
      </div>
      <Load q={q}>{(d) => d.rows.length === 0 ? <Panel><Empty>{filtered ? 'No orders match these filters.' : quotes ? 'No quotation requests yet.' : 'No orders yet. They appear here the moment a student submits the form.'}</Empty></Panel> : <>
        <Table label="Orders" head={['Order', 'Student', 'Work', 'Status', 'Payment', 'Total', 'Deadline']}>{d.rows.map((o: any) => (
          <tr key={o.id} className="cursor-pointer hover:bg-wash" onClick={(e) => { if (!(e.target as HTMLElement).closest('a') && !getSelection()?.toString()) void go(`/admin/orders/${o.id}`); }}>
            <td><Link className="link whitespace-nowrap" to={`/admin/orders/${o.id}`}>{o.ref}</Link><span className="block whitespace-nowrap text-soft">{dateTime(o.createdAt)}</span></td><td>{o.name}<span className="num block text-soft">{o.phone}</span></td><td className="min-w-52">{o.title}<span className="block text-soft">{o.serviceName}, {o.audience}</span></td>
            <td><StatusBadge s={o.status} /></td><td><PayBadge s={o.paymentState} /></td><td className="num whitespace-nowrap font-semibold">{o.totalPaise === null ? 'Not quoted' : formatPaise(o.totalPaise)}</td><td className="whitespace-nowrap">{dateTime(o.deadline)}</td></tr>))}</Table>
        <Pager total={d.total} page={d.page} size={d.pageSize} onPage={(p) => f.set('page', String(p))} /></>}</Load>
    </Page>
  );
}

const Row = ({ label, children }: { label: string; children: ReactNode }) => <div className="grid gap-0.5 py-2 sm:grid-cols-[9.5rem_1fr] sm:gap-4"><dt className="text-soft">{label}</dt><dd className="min-w-0 whitespace-pre-wrap break-words font-medium">{children}</dd></div>;

function StatusActions({ id, status, priced }: { id: string; status: OrderStatus; priced: boolean }) {
  const [to, setTo] = useState<OrderStatus | null>(null), [note, setNote] = useState('');
  const send = useSend(() => { setTo(null); setNote(''); });
  // Without a price the only way forward is a quotation the student accepts.
  const next = STATUS_TRANSITIONS[status].filter((s) => priced || ['received', 'under_review', 'cancelled'].includes(s));
  if (next.length === 0) return <p className="text-soft">This order is finished.</p>;
  const forward = (s: OrderStatus) => s !== 'cancelled' && ORDER_STATUSES.indexOf(s) > ORDER_STATUSES.indexOf(status);
  const main = next.find((s) => forward(s) && s !== 'payment_pending');
  return (
    <><div className="flex flex-wrap gap-2.5">{next.map((s) => <Button key={s} small tone={s === main ? 'blue' : 'white'} className={s === 'cancelled' ? '!text-red' : ''} onClick={() => setTo(s)}>{s === 'cancelled' ? 'Cancel order' : ORDER_STATUS_LABEL[s]}</Button>)}</div>
      <Dialog open={to !== null} onClose={() => { setTo(null); send.reset(); }} title={to === 'cancelled' ? 'Cancel this order?' : `Move to "${to ? ORDER_STATUS_LABEL[to] : ''}"?`}>
        <Field label="Message for the student" optional hint="Shown on their order page."><textarea className="field" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        {send.error && <Notice tone="error" className="mt-4">{send.error.message}</Notice>}
        <div className="mt-6 flex flex-wrap gap-3"><Button tone={to === 'cancelled' ? 'red' : 'blue'} busy={send.isPending} onClick={() => send.mutate({ path: `/orders/${id}/status`, body: { status: to, note } })}>{to === 'cancelled' ? 'Cancel order' : 'Update status'}</Button><Button tone="white" onClick={() => setTo(null)}>Go back</Button></div>
      </Dialog></>
  );
}

function QuoteBuilder({ id, last }: { id: string; last?: any }) {
  const [lines, setLines] = useState<{ label: string; amountPaise: number | null }[]>(last?.lines ?? [{ label: '', amountPaise: null }]), [message, setMessage] = useState(last?.message ?? ''), [until, setUntil] = useState(toIstLocal(new Date(Date.now() + 3 * 86_400_000)).slice(0, 10)), [errors, setErrors] = useState<Record<string, string>>({});
  const send = useSend(), total = lines.reduce((s, l) => s + (l.amountPaise ?? 0), 0);
  const edit = (i: number, p: object) => setLines((x) => x.map((l, j) => (j === i ? { ...l, ...p } : l)));
  const submit = () => { const body = { lines, message, validUntil: istToIso(`${until}T23:59`) }, e = zodErrors(quotationSchema, body); setErrors(e); if (!Object.keys(e).length) send.mutate({ path: `/orders/${id}/quotation`, body }, { onError: (x) => setErrors(x.fields) }); };
  return (
    <div className="grid gap-4">
      {lines.map((l, i) => <div key={i} className="grid grid-cols-[1fr_auto] items-start gap-3 sm:grid-cols-[1fr_10rem_auto]"><Field className="col-span-2 sm:col-span-1" label={i ? `Part ${i + 1}` : 'What it is for'} error={errors[`lines.${i}.label`]}><input className="field" placeholder="For example, 40 pages typed" value={l.label} onChange={(e) => edit(i, { label: e.target.value })} /></Field><Field label="Amount" error={errors[`lines.${i}.amountPaise`]}><Rupees value={l.amountPaise} onChange={(v) => edit(i, { amountPaise: v })} /></Field><Button small tone="white" className="mt-8" disabled={lines.length === 1} onClick={() => setLines(lines.filter((_, j) => j !== i))} aria-label={`Remove part ${i + 1}`}>Remove</Button></div>)}
      <div><Button small tone="white" onClick={() => setLines([...lines, { label: '', amountPaise: null }])}>Add another part</Button></div>
      <div className="grid gap-4 sm:grid-cols-[1fr_12rem]"><Field label="Message" optional><textarea className="field" rows={2} value={message} onChange={(e) => setMessage(e.target.value)} /></Field><Field label="Valid until" error={errors.validUntil}><input className="field" type="date" value={until} onChange={(e) => setUntil(e.target.value)} /></Field></div>
      {errors.lines && <Notice tone="error">{errors.lines}</Notice>}{send.error && Object.keys(errors).length === 0 && <Notice tone="error">{send.error.message}</Notice>}
      <div className="flex flex-wrap items-center justify-between gap-4 border-t-2 border-dashed border-line pt-4"><p className="display text-3xl">{formatPaise(total)}</p><Button busy={send.isPending} onClick={submit}>{last?.status === 'sent' ? 'Replace quotation' : 'Send quotation'}</Button></div>
    </div>
  );
}

/** Used on the order page and in the payments list, so checking a payment works the same in both. */
export function PaymentActions({ p }: { p: any }) {
  const [mode, setMode] = useState<'approve' | 'reject' | 'collect' | null>(null), [note, setNote] = useState(''), [amount, setAmount] = useState<number | null>(p.amountPaise);
  const send = useSend(() => setMode(null)), close = () => { setMode(null); send.reset(); };
  if (!['pending_verification', 'pending_collection'].includes(p.status)) return null;
  const go = () => mode === 'collect' ? send.mutate({ path: `/payments/${p.id}/collect`, body: { amountPaise: amount, note } }) : send.mutate({ path: `/payments/${p.id}/review`, body: { approve: mode === 'approve', note } });
  const ref = p.reference ?? p.upiReference;
  return (
    <><div className="flex flex-wrap gap-2">{p.status === 'pending_collection' ? <Button small onClick={() => { setAmount(p.amountPaise); setMode('collect'); }}>Confirm cash</Button> : <><Button small onClick={() => setMode('approve')}>Approve</Button><Button small tone="white" onClick={() => setMode('reject')}>Reject</Button></>}</div>
      <Dialog open={mode !== null} onClose={close} title={{ approve: 'Did this money reach your account?', reject: 'Reject this payment?', collect: 'Cash received?' }[mode ?? 'approve']}>
        {mode === 'collect' ? <Field label="Amount received"><Rupees value={amount} onChange={setAmount} /></Field> : <p>{mode === 'approve' ? <>Check your bank or UPI app for <strong>{formatPaise(p.amountPaise)}</strong> with reference <strong className="break-all">{ref}</strong>. A screenshot alone is not proof.</> : 'The student will see your note and can send the payment details again.'}</p>}
        <Field className="mt-4" label={mode === 'reject' ? 'Reason, shown to the student' : 'Note'} optional={mode !== 'reject'}><input className="field" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        {send.error && <Notice tone="error" className="mt-4">{send.error.message}</Notice>}
        <div className="mt-6 flex flex-wrap gap-3"><Button tone={mode === 'reject' ? 'red' : 'blue'} busy={send.isPending} disabled={(mode === 'collect' && !amount) || (mode === 'reject' && !note.trim())} onClick={go}>{{ approve: 'Yes, it arrived', reject: 'Reject payment', collect: 'Confirm cash' }[mode ?? 'approve']}</Button><Button tone="white" onClick={close}>Go back</Button></div>
      </Dialog></>
  );
}

export const mapLink = (l: any) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(l.lat !== null ? `${l.lat},${l.lng}` : `${l.address} ${l.pincode}`)}`;
export function PlaceActions({ l }: { l: any }) {
  const send = useSend();
  return l.state !== 'requested' ? null : <div><div className="flex flex-wrap gap-2"><Button small busy={send.isPending} onClick={() => send.mutate({ path: `/locations/${l.id}/review`, body: { approve: true } })}>Approve</Button><Button small tone="white" disabled={send.isPending} onClick={() => send.mutate({ path: `/locations/${l.id}/review`, body: { approve: false } })}>Reject</Button></div>{send.error && <p role="alert" className="mt-2 font-semibold text-red">{send.error.message}</p>}</div>;
}

function EditOrder({ o }: { o: any }) {
  const [open, setOpen] = useState(false), [deadline, setDeadline] = useState(''), [method, setMethod] = useState('');
  const send = useSend(() => setOpen(false));
  return <><button type="button" className="link" onClick={() => { setDeadline(toIstLocal(o.deadline)); setMethod(o.deliveryMethod); send.reset(); setOpen(true); }}>Change deadline or delivery</button>
    <Dialog open={open} onClose={() => setOpen(false)} title="Change deadline or delivery"><div className="grid gap-4"><Field label="Deadline" hint="Indian time"><input type="datetime-local" className="field" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></Field><Field label="Delivery"><select className="field" value={method} onChange={(e) => setMethod(e.target.value)}><option value="delivery">Deliver to the student</option><option value="collection">Student collects</option></select></Field>{send.error && <Notice tone="error">{send.error.message}</Notice>}<div><Button busy={send.isPending} disabled={!istToIso(deadline)} onClick={() => send.mutate({ path: `/orders/${o.id}`, method: 'PATCH', body: { deadline: istToIso(deadline), deliveryMethod: method } })}>Save changes</Button></div></div></Dialog></>;
}

function Notes({ id, notes }: { id: string; notes: any[] }) {
  const [body, setBody] = useState(''), send = useSend(() => setBody(''));
  return <Panel title="Private notes"><form onSubmit={(e) => { e.preventDefault(); if (body.trim()) send.mutate({ path: `/orders/${id}/notes`, body: { body } }); }} className="grid gap-3"><textarea aria-label="New private note" placeholder="Only admins see these" className="field" rows={2} value={body} onChange={(e) => setBody(e.target.value)} /><Button type="submit" small className="justify-self-start" busy={send.isPending} disabled={!body.trim()}>Add note</Button>{send.error && <Notice tone="error">{send.error.message}</Notice>}</form>
    {notes.length > 0 && <ul className="mt-4 divide-y divide-line">{notes.map((n) => <li key={n.id} className="py-2.5"><p className="whitespace-pre-wrap break-words">{n.body}</p><p className="text-[0.95rem] text-soft">{n.admin ?? 'Former admin'}, {dateTime(n.at)}</p></li>)}</ul>}</Panel>;
}

function Messages({ items, phone }: { items: any[]; phone: string }) {
  const [key, setKey] = useState(items[0]?.key ?? ''), t = items.find((x) => x.key === key);
  return <Panel title="Message on WhatsApp">{items.length === 0 ? <p className="text-soft">Add a template in <Link className="link" to="/admin/templates">WhatsApp templates</Link>.</p> : <><Select label="Message" value={key} onChange={setKey} options={items.map((x) => [x.key, x.label] as const)} /><p className="mt-3 whitespace-pre-wrap break-words rounded-xl bg-wash p-3">{t?.text}</p><a className="btn btn-sm mt-4" href={t?.link} target="_blank" rel="noreferrer"><WhatsappLogo size={20} weight="fill" />Open in WhatsApp</a><p className="mt-3 text-[0.95rem] text-soft">You press send in WhatsApp. Nothing is sent automatically.</p></>}<a className="link mt-3 inline-flex items-center gap-1.5" href={`tel:+91${phone}`}><Phone size={18} weight="fill" />Call {phone}</a></Panel>;
}

export function OrderPage() {
  const { id } = useParams(), q = useGet(`/orders/${id}`, { every: 60_000 });
  return <Load q={q}>{(d) => {
    const o = d.order, active = d.locations.find((l: any) => l.state === 'active'), asked = d.locations.find((l: any) => l.state === 'requested'), quoting = o.pricingMode === 'quotation' && ['received', 'under_review', 'quotation_sent'].includes(o.status), lastQuote = d.quotations[0];
    return (
      <Page title={o.ref} lead={`${o.workTitle}. Received ${dateTime(o.createdAt)}.`} actions={<div className="grid gap-1 text-right"><StatusBadge s={o.status} /><PayBadge s={o.paymentState} /></div>}>
        <div className="grid items-start gap-5 xl:grid-cols-[1fr_22rem]">
          <div className="grid min-w-0 gap-5">
            <Panel title="Move this order"><StatusActions key={o.status} id={o.id} status={o.status} priced={o.totalPaise !== null} /></Panel>
            {quoting && <Panel title={lastQuote?.status === 'sent' ? 'Quotation sent' : 'Write a quotation'}>{lastQuote && <p className="mb-4 text-soft">{lastQuote.status === 'sent' ? `${formatPaise(lastQuote.totalPaise)}, valid until ${dateOnly(lastQuote.validUntil)}. The student has not answered yet. Sending a new one replaces it.` : lastQuote.status === 'rejected' ? `The student declined ${formatPaise(lastQuote.totalPaise)} on ${dateOnly(lastQuote.respondedAt)}.` : ''}</p>}<QuoteBuilder key={`${lastQuote?.id}${lastQuote?.status}`} id={o.id} last={lastQuote} /></Panel>}
            <Panel title="Payment" actions={<span className="num font-bold">{o.totalPaise === null ? 'No price yet' : `${formatPaise(o.paidPaise)} of ${formatPaise(o.totalPaise)}`}</span>}>
              {d.payments.length === 0 ? <p className="text-soft">{o.paymentMethod ? `Chosen method: ${PAYMENT_METHOD_LABEL[o.paymentMethod as 'upi']}. Nothing received yet.` : 'No payment yet.'}</p> : <ul className="divide-y divide-line">{d.payments.map((p: any) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div className="min-w-0"><p><span className="num font-bold">{formatPaise(p.amountPaise)}</span> {PAYMENT_METHOD_LABEL[p.method as 'upi']}, {RECORD_LABEL[p.status]}</p><p className="break-all text-[0.95rem] text-soft">{[p.upiReference ?? p.razorpayPaymentId, dateTime(p.paidAt ?? p.createdAt), p.reviewer && `checked by ${p.reviewer}`, p.note].filter(Boolean).join(', ')}</p>{p.proofFileId && <a className="link text-[0.95rem]" href={`/api/admin/files/${p.proofFileId}/download`}>Download screenshot</a>}</div><PaymentActions p={p} /></li>)}</ul>}
              {o.priceBreakdown && <details className="mt-3 border-t border-line pt-3"><summary className="link inline">Price breakdown</summary><div className="pt-3"><PriceLines b={o.priceBreakdown} /></div></details>}
              {o.status === 'cancelled' && o.paidPaise > 0 && <Notice tone="warn" className="mt-4">This order is cancelled but {formatPaise(o.paidPaise)} was received. Refund it from your bank, UPI app or Razorpay. This dashboard does not send refunds.</Notice>}
            </Panel>
            <Panel title="Brief" actions={<EditOrder o={o} />}><dl className="divide-y divide-line"><Row label="Service">{o.serviceName}</Row><Row label="Subject">{o.subject}</Row>{o.classLevel ? <Row label="Class">{o.classLevel}</Row> : <><Row label="College">{o.collegeName}</Row><Row label="Course">{o.course}, {o.semester}</Row></>}<Row label="Work type">{WORK_FORMAT_LABEL[o.workFormat as 'mixed']}</Row><Row label="Description">{o.workDescription}</Row><Row label="Pages">{o.pages}{o.quantity > 1 && ` × ${o.quantity} copies`}</Row><Row label="Deadline">{longDate(o.deadline)}</Row><Row label="Materials">{o.materialBy === 'assignart' ? 'AssignArt brings them' : 'Student gives them'}</Row>{o.specialInstructions && <Row label="Instructions">{o.specialInstructions}</Row>}{o.additionalRequirements && <Row label="Also">{o.additionalRequirements}</Row>}</dl></Panel>
            <Panel title="Files">{d.files.length === 0 ? <p className="text-soft">The student did not attach any files.</p> : <ul className="divide-y divide-line">{d.files.map((x: any) => <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5"><span className="min-w-0"><span className="block break-all font-medium">{x.name}</span><span className="text-[0.95rem] text-soft">{bytes(x.size)}{x.purpose === 'payment_proof' && ', payment screenshot'}{x.inDrive && ', copied to Drive'}</span></span><a className="btn btn-white btn-sm" href={`/api/admin/files/${x.id}/download`}><DownloadSimple size={18} weight="bold" />Download</a></li>)}</ul>}</Panel>
          </div>
          <div className="grid min-w-0 gap-5">
            <Panel title={o.contactName}><p className="num">{o.contactPhone}{o.contactWhatsapp !== o.contactPhone && <span className="block text-soft">WhatsApp {o.contactWhatsapp}</span>}</p>{o.contactEmail && <a className="link break-all" href={`mailto:${o.contactEmail}`}>{o.contactEmail}</a>}
              <div className="mt-4 border-t border-line pt-4"><h3 className="flex items-center gap-2 text-lg"><MapPin size={20} weight="fill" className="text-pink-dark" />{o.deliveryMethod === 'delivery' ? 'Deliver to' : 'Student collects'}</h3>{o.deliveryMethod === 'delivery' && active && <><p className="mt-1 break-words">{active.address}, {active.pincode}{active.landmark && <span className="block text-soft">Near {active.landmark}</span>}{active.instructions && <span className="block text-soft">{active.instructions}</span>}</p><p className="mt-1 text-[0.95rem] text-soft">{active.distanceKm !== null ? `About ${active.distanceKm} km from the centre` : 'Distance not checked, only the pincode. Call to confirm.'}</p><a className="link" href={mapLink(active)} target="_blank" rel="noreferrer">Open in Google Maps</a></>}</div>
              {asked && <Notice tone="warn" className="mt-4"><p><strong>New address asked for:</strong> {asked.address}, {asked.pincode}{asked.distanceKm !== null && ` (${asked.distanceKm} km)`}</p><p className="mb-3"><a className="link" href={mapLink(asked)} target="_blank" rel="noreferrer">Open in Google Maps</a></p><PlaceActions l={asked} /></Notice>}</Panel>
            <Messages key={o.status} items={d.whatsapp} phone={o.contactPhone} />
            <Notes id={o.id} notes={d.notes} />
            <Panel title="History"><ol className="grid gap-3">{d.history.map((h: any) => <li key={h.id}><p className="font-semibold">{ORDER_STATUS_LABEL[h.to as OrderStatus]}</p>{h.note && <p className="break-words">{h.note}</p>}<p className="text-[0.95rem] text-soft">{h.admin ?? { student: 'Student', admin: 'Admin', system: 'System' }[h.actor as 'student']}, {dateTime(h.at)}</p></li>)}</ol>
              {d.sheetSync && <p className="mt-4 border-t border-line pt-3 text-[0.95rem] text-soft">Google Sheets: {{ pending: 'waiting to sync', synced: `synced ${d.sheetSync.syncedAt ? dateTime(d.sheetSync.syncedAt) : ''}`, failed: 'failed' }[d.sheetSync.status as 'pending']}</p>}</Panel>
          </div>
        </div>
      </Page>);
  }}</Load>;
}
