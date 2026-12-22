import { DownloadSimple } from '@phosphor-icons/react';
import { formatPaise, PAYMENT_METHOD_LABEL, whatsappLink } from '@assignart/shared';
import { useState } from 'react';
import { Link } from 'react-router';
import { Button, Notice } from '../components/ui.tsx';
import { bytes, dateOnly, dateTime } from '../lib/dates.ts';
import { DayBars, RankBars } from './Chart.tsx';
import { Empty, Load, Page, Pager, Panel, RECORD_LABEL, SearchBox, Select, StatusBadge, Table, useFilters, useGet, useSend } from './kit.tsx';
import { mapLink, PaymentActions, PlaceActions } from './Orders.tsx';

const OrderRef = ({ r }: { r: any }) => <Link className="link whitespace-nowrap" to={`/admin/orders/${r.orderId}`}>{r.ref}</Link>;

export function Payments() {
  const f = useFilters(), page = Number(f.get('page')) || 1, q = useGet(`/payments?status=${f.get('status')}&page=${page}`);
  return (
    <Page title="Payments" lead="UPI transfers count only after you approve them. Cash counts only after you confirm it. Razorpay payments confirm themselves." actions={<a className="btn btn-white btn-sm" href="/api/admin/export/payments"><DownloadSimple size={20} weight="bold" />Export CSV</a>}>
      <div className="mb-4"><Select label="Payment status" value={f.get('status')} onChange={(v) => f.set('status', v)} options={[['', 'All payments'], ['pending_verification', 'To verify'], ['pending_collection', 'To collect'], ['paid', 'Received'], ['rejected', 'Rejected'], ['created', 'Started, not finished']]} /></div>
      <Load q={q}>{(d) => d.rows.length === 0 ? <Panel><Empty>No payments here.</Empty></Panel> : <><Table label="Payments" head={['Order', 'Student', 'Method', 'Amount', 'Status', 'Reference', 'Date', <span className="sr-only">Actions</span>]}>{d.rows.map((p: any) => <tr key={p.id}><td><OrderRef r={p} /></td><td>{p.name}</td><td>{PAYMENT_METHOD_LABEL[p.method as 'upi']}</td><td className="num font-bold">{formatPaise(p.amountPaise)}</td><td>{RECORD_LABEL[p.status]}{p.note && <span className="block text-soft">{p.note}</span>}</td><td className="break-all">{p.reference}{p.proofFileId && <a className="link block" href={`/api/admin/files/${p.proofFileId}/download`}>Screenshot</a>}</td><td className="whitespace-nowrap">{dateTime(p.paidAt ?? p.createdAt)}</td><td><PaymentActions p={p} /></td></tr>)}</Table><Pager total={d.total} page={d.page} size={d.pageSize} onPage={(n) => f.set('page', String(n))} /></>}</Load>
    </Page>
  );
}

export function Locations() {
  const q = useGet('/locations', { every: 60_000 });
  return <Page title="Deliveries" lead="Addresses for open orders. Change requests come first."><Load q={q}>{(d) => d.rows.length === 0 ? <Panel><Empty>No open deliveries.</Empty></Panel> : <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">{d.rows.map((l: any) => <li key={l.id} className={`tile flex flex-col gap-3 p-5 ${l.state === 'requested' ? '!border-marigold' : ''}`}><div className="flex flex-wrap items-center justify-between gap-2"><OrderRef r={l} /><StatusBadge s={l.status} /></div>{l.state === 'requested' && <p className="font-bold">Wants to change to this address</p>}<p className="break-words">{l.name}<br />{l.address}, {l.pincode}{l.landmark && <><br />Near {l.landmark}</>}{l.instructions && <span className="block text-soft">{l.instructions}</span>}</p><p className={l.areaStatus === 'unverified' ? 'font-semibold' : 'text-soft'}>{l.distanceKm !== null ? `About ${l.distanceKm} km from the centre` : 'Distance not checked. Call to confirm.'}</p><div className="mt-auto grid gap-3"><a className="link justify-self-start" href={mapLink(l)} target="_blank" rel="noreferrer">Open in Google Maps</a><PlaceActions l={l} /></div></li>)}</ul>}</Load></Page>;
}

export function Messages() {
  const q = useGet('/messages'), send = useSend();
  return <Page title="Messages" lead="Notes sent from the contact page."><Load q={q}>{(d) => d.rows.length === 0 ? <Panel><Empty>No messages yet.</Empty></Panel> : <ul className="grid gap-4">{d.rows.map((m: any) => <li key={m.id} className={`tile p-5 ${m.handledAt ? 'opacity-75' : ''}`}><div className="flex flex-wrap justify-between gap-2"><p className="font-bold">{m.name}, <span className="num">{m.phone}</span></p><p className="text-soft">{dateTime(m.createdAt)}</p></div><p className="mt-2 whitespace-pre-wrap break-words">{m.message}</p><div className="mt-4 flex flex-wrap items-center gap-3"><a className="btn btn-white btn-sm" href={whatsappLink(m.phone, `Hi ${m.name}, this is AssignArt. `)} target="_blank" rel="noreferrer">Reply on WhatsApp</a>{m.handledAt ? <span className="text-soft">Done {dateOnly(m.handledAt)}</span> : <Button small busy={send.isPending && send.variables?.path === `/messages/${m.id}/handled`} onClick={() => send.mutate({ path: `/messages/${m.id}/handled` })}>Mark as done</Button>}</div></li>)}</ul>}</Load></Page>;
}

export function Students() {
  const f = useFilters(), page = Number(f.get('page')) || 1, q = useGet(`/students?q=${encodeURIComponent(f.get('q'))}&page=${page}`);
  return <Page title="Students" lead="One record for each mobile number." actions={<a className="btn btn-white btn-sm" href="/api/admin/export/students"><DownloadSimple size={20} weight="bold" />Export CSV</a>}><div className="mb-4"><SearchBox label="Name, mobile or email" value={f.get('q')} onChange={(v) => f.set('q', v)} /></div>
    <Load q={q}>{(d) => d.rows.length === 0 ? <Panel><Empty>{f.get('q') ? 'No student matches this search.' : 'No students yet.'}</Empty></Panel> : <><Table label="Students" head={['Student', 'Mobile', 'Email', 'Orders', 'Paid', 'First order']}>{d.rows.map((s: any) => <tr key={s.id}><td className="font-semibold">{s.name}</td><td className="num">{s.phone}</td><td className="break-all">{s.email}</td><td><Link className="link num" to={`/admin/orders?q=${s.phone}`}>{s.orders}</Link></td><td className="num">{formatPaise(s.paidPaise)}</td><td className="whitespace-nowrap">{dateOnly(s.createdAt)}</td></tr>)}</Table><Pager total={d.total} page={d.page} size={d.pageSize} onPage={(n) => f.set('page', String(n))} /></>}</Load></Page>;
}

export function FileList() {
  const q = useGet('/files');
  return <Page title="Files" lead="The latest 200 uploads. Every download is recorded in the activity log."><Load q={q}>{(d) => d.rows.length === 0 ? <Panel><Empty>No files yet.</Empty></Panel> : <Table label="Files" head={['File', 'Order', 'Type', 'Size', 'Added', 'Drive', <span className="sr-only">Download</span>]}>{d.rows.map((x: any) => <tr key={x.id}><td className="min-w-52 break-all font-medium">{x.name}</td><td><OrderRef r={x} /></td><td className="whitespace-nowrap">{x.purpose === 'payment_proof' ? 'Payment screenshot' : 'Reference'}</td><td className="num whitespace-nowrap">{bytes(x.size)}</td><td className="whitespace-nowrap">{dateTime(x.createdAt)}</td><td>{x.inDrive ? 'Copied' : 'Not copied'}</td><td><a className="link" href={`/api/admin/files/${x.id}/download`} aria-label={`Download ${x.name}`}>Download</a></td></tr>)}</Table>}</Load></Page>;
}

export function Analytics() {
  const [days, setDays] = useState('30'), q = useGet(`/analytics?days=${days}`);
  return <Page title="Analytics" lead="Counted from your own orders and confirmed payments, in Indian time." actions={<Select label="Period" value={days} onChange={setDays} options={[['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days']]} />}><Load q={q}>{(d) => <div className="grid gap-5 xl:grid-cols-2">
    <DayBars title="Orders" data={d.days.map((x: any) => ({ day: x.day, value: x.orders }))} format={(n) => String(Math.round(n * 10) / 10)} /><DayBars title="Money received" data={d.days.map((x: any) => ({ day: x.day, value: x.revenuePaise }))} format={(n) => formatPaise(Math.round(n))} floor={100_00} />
    <RankBars title="Orders by service" rows={d.byService} empty="No orders in this period." /><RankBars title="Orders by student type" rows={d.byAudience.map((x: any) => ({ name: x.audience === 'school' ? 'School' : 'College', n: x.n }))} empty="No orders in this period." /></div>}</Load></Page>;
}

const ACTION: Record<string, string> = { login: 'Signed in', 'login.failed': 'Failed sign-in', 'password.change': 'Changed password', 'order.status': 'Changed order status', 'order.edit': 'Edited order', 'quotation.send': 'Sent quotation', 'payment.approve': 'Approved payment', 'payment.reject': 'Rejected payment', 'payment.cod_collected': 'Confirmed cash', 'location.approve': 'Approved address', 'location.reject': 'Rejected address', 'file.download': 'Downloaded file', 'service.update': 'Updated service', 'service.create': 'Added service', 'service.enable': 'Turned service on', 'service.disable': 'Turned service off', 'settings.update': 'Saved settings', 'sync.retry': 'Started a sync', export: 'Exported data' };
export function Activity() {
  const q = useGet('/audit');
  return <Page title="Export and activity"><Panel title="Export to CSV"><p className="mb-4 text-soft">These files contain student contact details. Keep them private.</p><div className="flex flex-wrap gap-3">{['orders', 'payments', 'students'].map((x) => <a key={x} className="btn btn-white btn-sm" href={`/api/admin/export/${x}`}><DownloadSimple size={18} weight="bold" />{x[0]!.toUpperCase() + x.slice(1)}</a>)}</div></Panel>
    <h2 className="mb-3 mt-8 text-xl">Recent activity</h2><Load q={q}>{(d) => d.rows.length === 0 ? <Notice>Nothing yet.</Notice> : <Table label="Activity" head={['When', 'Who', 'What', 'Where from']}>{d.rows.map((a: any) => <tr key={a.id}><td className="whitespace-nowrap">{dateTime(a.createdAt)}</td><td className="break-all">{a.adminEmail}</td><td>{ACTION[a.action] ?? a.action}{/^(order|payment|location|quotation)\./.test(a.action) ? <> <Link className="link" to={`/admin/orders/${a.target}`}>Open order</Link></> : ['export', 'settings.update'].includes(a.action) && `: ${a.target}`}</td><td className="num">{a.ip}</td></tr>)}</Table>}</Load></Page>;
}
