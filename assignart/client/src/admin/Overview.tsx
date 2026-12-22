import { formatPaise } from '@assignart/shared';
import { Link } from 'react-router';
import { Button, ButtonLink, Notice } from '../components/ui.tsx';
import { dateTime } from '../lib/dates.ts';
import { Empty, Load, Page, Panel, PayBadge, StatusBadge, Table, useGet, useSend } from './kit.tsx';

const Stat = ({ to, label, value, tone = 'bg-white', big }: { to: string; label: string; value: React.ReactNode; tone?: string; big?: boolean }) => <Link to={to} className={`flex flex-col justify-between gap-3 rounded-3xl p-5 transition-transform hover:-translate-y-1 ${tone}`}><span className="font-semibold">{label}</span><span className={`display num ${big ? 'text-4xl sm:text-5xl' : 'text-4xl'}`}>{value}</span></Link>;

export default function Overview() {
  const q = useGet('/overview', { every: 30_000 }), read = useSend();
  return (
    <Page title="Overview" actions={<ButtonLink small to="/admin/orders">See all orders</ButtonLink>}>
      <Load q={q}>{(o) => (
        <div className="grid gap-5">
          {o.samplePricing.length > 0 && <Notice tone="warn"><strong>Sample prices are still in use</strong> for {o.samplePricing.join(', ')}. On the live site these services ask for a quotation instead. <Link className="link" to="/admin/pricing">Set your prices</Link></Notice>}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Stat big to="/admin/orders?status=received" label="New orders" value={o.orders.new} tone="bg-blue text-white" />
            <Stat big to="/admin/payments?status=pending_verification" label="Payments to verify" value={o.payments.toVerify} tone="bg-marigold" />
            <Stat big to="/admin/payments?status=pending_collection" label="Cash to collect" value={formatPaise(o.payments.toCollectPaise)} tone="bg-pale" />
            <Stat big to="/admin/payments?status=paid" label="Money received" value={formatPaise(o.payments.revenuePaise)} tone="bg-ink text-white" />
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
            <Stat to="/admin/orders" label="All orders" value={o.orders.total} /><Stat to="/admin/orders" label="Waiting" value={o.orders.pending} /><Stat to="/admin/orders" label="In progress" value={o.orders.inProgress} /><Stat to="/admin/orders?status=delivered" label="Delivered" value={o.orders.completed} /><Stat to="/admin/orders?status=cancelled" label="Cancelled" value={o.orders.cancelled} />
          </div>
          <div className="grid items-start gap-5 xl:grid-cols-[1fr_22rem]">
            <div className="min-w-0"><h2 className="mb-3 text-xl">Next deadlines</h2>{o.dueSoon.length === 0 ? <Panel><Empty>No open orders yet. New orders show up here with the closest deadline first.</Empty></Panel> : <Table label="Next deadlines" head={['Order', 'Student', 'Deadline', 'Status', 'Payment']}>{o.dueSoon.map((x: any) => { const late = Date.parse(x.deadline) < Date.now(); return <tr key={x.id}><td><Link className="link whitespace-nowrap" to={`/admin/orders/${x.id}`}>{x.ref}</Link><span className="block text-soft">{x.serviceName}</span></td><td>{x.name}</td><td className={`whitespace-nowrap ${late ? 'font-bold text-red' : ''}`}>{dateTime(x.deadline)}{late && <span className="block">Overdue</span>}</td><td><StatusBadge s={x.status} /></td><td><PayBadge s={x.paymentState} /></td></tr>; })}</Table>}</div>
            <Panel title="Notifications" actions={o.unread > 0 && <Button small tone="white" busy={read.isPending} onClick={() => read.mutate({ path: '/notifications/read' })}>Mark all read</Button>}>
              {o.notifications.length === 0 ? <Empty>Nothing yet.</Empty> : <ul className="divide-y divide-line">{o.notifications.map((n: any) => <li key={n.id} className="flex gap-3 py-2.5"><span className={`mt-2 size-2.5 shrink-0 rounded-full ${n.readAt ? 'bg-transparent' : 'bg-blue'}`} /><span className="min-w-0"><Link className="font-medium hover:underline" to={n.orderId ? `/admin/orders/${n.orderId}` : '/admin/messages'}>{n.title ?? n.message}</Link><span className="block text-[0.95rem] text-soft">{dateTime(n.createdAt)}</span></span></li>)}</ul>}
            </Panel>
          </div>
        </div>)}</Load>
    </Page>
  );
}
