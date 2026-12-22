import { ChartBar, ChatCircleText, ClipboardText, CurrencyInr, FileText, Files, GearSix, House, List, MapPin, MapTrifold, NotePencil, Plugs, Scroll, SignOut, Student, Tag, UserCircle, WhatsappLogo, X, type Icon } from '@phosphor-icons/react';
import { loginSchema } from '@assignart/shared';
import { useQueryClient } from '@tanstack/react-query';
import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router';
import { Logo } from '../components/Layout.tsx';
import { Button, Field, Loading, LoadError, Notice } from '../components/ui.tsx';
import { api, ApiError } from '../lib/api.ts';
import { Page, useGet, zodErrors } from './kit.tsx';
import Overview from './Overview.tsx';
import { OrderList, OrderPage } from './Orders.tsx';

const L = <K extends string>(load: () => Promise<Record<K, React.ComponentType>>, name: K) => lazy(async () => ({ default: (await load())[name] }));
const lists = () => import('./Lists.tsx'), setup = () => import('./Setup.tsx');
const Payments = L(lists, 'Payments'), Students = L(lists, 'Students'), FileList = L(lists, 'FileList'), Locations = L(lists, 'Locations'), Messages = L(lists, 'Messages');
const Analytics = L(lists, 'Analytics'), Activity = L(lists, 'Activity');
const Pricing = L(setup, 'Pricing'), ServiceForm = L(setup, 'ServiceForm'), Templates = L(setup, 'Templates'), Content = L(setup, 'Content'), Area = L(setup, 'Area'), Settings = L(setup, 'Settings'), Integrations = L(setup, 'Integrations'), Profile = L(setup, 'Profile');

const MENU: [string, [string, string, Icon, string?][]][] = [
  ['Work', [['', 'Overview', House], ['orders', 'Orders', ClipboardText, 'new'], ['quotations', 'Quotations', Scroll], ['payments', 'Payments', CurrencyInr, 'pay'], ['locations', 'Deliveries', MapPin, 'moves'], ['messages', 'Messages', ChatCircleText, 'messages']]],
  ['Records', [['students', 'Students', Student], ['files', 'Files', Files], ['analytics', 'Analytics', ChartBar], ['activity', 'Export and activity', FileText]]],
  ['Set up', [['pricing', 'Services and pricing', Tag], ['service-area', 'Service area', MapTrifold], ['settings', 'Payments and business', GearSix], ['content', 'Website content', NotePencil], ['templates', 'WhatsApp templates', WhatsappLogo], ['integrations', 'Integrations', Plugs], ['profile', 'Your account', UserCircle]]],
];

function Login() {
  const cache = useQueryClient(), [email, setEmail] = useState(''), [password, setPassword] = useState(''), [errors, setErrors] = useState<Record<string, string>>({}), [fail, setFail] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { document.title = 'Sign in | AssignArt admin'; }, []);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); const x = zodErrors(loginSchema, { email, password }); setErrors(x); setFail('');
    if (Object.keys(x).length) return;
    setBusy(true);
    try { await api('/admin/login', { body: { email, password } }); await cache.resetQueries({ queryKey: ['admin'] }); } catch (y) { setFail((y as Error).message); setBusy(false); }
  };
  return (
    <main className="grid min-h-svh place-items-center bg-ink p-5"><form noValidate onSubmit={submit} className="grid w-full max-w-md gap-5 rounded-3xl bg-white p-7 sm:p-9"><Logo /><h1 className="mt-2 text-3xl">Admin sign in</h1>
      <Field label="Email" error={errors.email}><input className="field" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <Field label="Password" error={errors.password}><input className="field" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
      {fail && <Notice tone="error">{fail}</Notice>}<Button type="submit" busy={busy}>Sign in</Button><Link to="/" className="link justify-self-start">Back to the website</Link></form></main>
  );
}

export default function Admin() {
  const me = useGet<{ admin: { name: string; email: string } }>('/me'), signedIn = Boolean(me.data) && !(me.error instanceof ApiError && me.error.status === 401);
  if (me.isPending) return <main className="py-40"><Loading label="Checking your session" /></main>;
  if (!signedIn) return me.error instanceof ApiError && me.error.status === 401 ? <Login /> : <main className="wrap max-w-xl py-40"><LoadError error={me.error} retry={me.refetch} /></main>;
  return <Shell name={me.data!.admin.name} />;
}

function Shell({ name }: { name: string }) {
  const { pathname } = useLocation(), cache = useQueryClient(), [open, setOpen] = useState(false);
  const o = useGet('/overview', { every: 30_000 }).data;
  const badge: Record<string, number> = { new: o?.orders.new, pay: o?.payments.toVerify, moves: o?.locationRequests, messages: o?.openMessages };
  useEffect(() => { setOpen(false); scrollTo(0, 0); }, [pathname]);
  const signOut = async () => { await api('/admin/logout', { method: 'POST', body: {} }).catch(() => {}); cache.removeQueries({ queryKey: ['admin'], predicate: (q) => q.queryKey[1] !== '/me' }); await cache.resetQueries({ queryKey: ['admin', '/me'] }); };
  return (
    <div className="min-h-svh bg-wash lg:grid lg:grid-cols-[16.5rem_1fr]">
      <a href="#main" className="btn btn-sm fixed left-4 top-3 z-[60] -translate-y-24 focus:translate-y-0">Skip to content</a>
      <header className="on-dark sticky top-0 z-40 flex h-16 items-center justify-between bg-ink px-4 text-white lg:hidden"><Link to="/admin" aria-label="Admin overview"><Logo light /></Link><button type="button" className="relative p-2" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="admin-menu" onClick={() => setOpen(!open)}>{open ? <X size={28} weight="bold" /> : <List size={28} weight="bold" />}</button></header>
      <aside id="admin-menu" className={`on-dark z-30 flex-col overflow-y-auto bg-ink text-white max-lg:fixed max-lg:inset-0 max-lg:pt-16 lg:sticky lg:top-0 lg:flex lg:h-svh ${open ? 'flex' : 'hidden'}`}>
        <Link to="/admin" aria-label="Admin overview" className="hidden px-6 pb-2 pt-6 lg:block"><Logo light /></Link>
        <nav aria-label="Admin" className="flex-1 px-3 py-4">{MENU.map(([title, items]) => <div key={title} className="mb-5"><h2 className="mb-1 px-3 text-[0.95rem] font-semibold tracking-normal text-mist">{title}</h2><ul>{items.map(([to, label, I, b]) => <li key={to}><NavLink end={!to} to={`/admin${to && `/${to}`}`} className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-xl px-3 text-[0.95rem] lg:min-h-10 ${isActive ? 'bg-blue font-bold' : 'hover:bg-white/10'}`}><I size={21} weight="fill" /><span className="flex-1">{label}</span>{b && badge[b]! > 0 && <span className="num rounded-lg bg-marigold px-2 text-[0.95rem] font-bold text-ink">{badge[b]}<span className="sr-only"> waiting</span></span>}</NavLink></li>)}</ul></div>)}</nav>
        <div className="flex items-center justify-between gap-3 border-t border-white/15 px-5 py-4"><span className="truncate">{name}</span><button type="button" onClick={signOut} className="flex items-center gap-2 rounded-lg p-2 font-semibold hover:bg-white/10"><SignOut size={20} weight="bold" />Sign out</button></div>
      </aside>
      <main id="main" tabIndex={-1} className="min-w-0 p-4 pb-24 outline-none sm:p-7 lg:p-9"><Suspense fallback={<Loading />}><Routes>
        <Route index element={<Overview />} /><Route path="orders" element={<OrderList />} /><Route path="quotations" element={<OrderList key="q" quotes />} /><Route path="orders/:id" element={<OrderPage />} />
        <Route path="payments" element={<Payments />} /><Route path="locations" element={<Locations />} /><Route path="messages" element={<Messages />} /><Route path="students" element={<Students />} /><Route path="files" element={<FileList />} /><Route path="analytics" element={<Analytics />} /><Route path="activity" element={<Activity />} />
        <Route path="pricing" element={<Pricing />} /><Route path="pricing/:id" element={<ServiceForm />} /><Route path="service-area" element={<Area />} /><Route path="settings" element={<Settings />} /><Route path="content" element={<Content />} /><Route path="templates" element={<Templates />} /><Route path="integrations" element={<Integrations />} /><Route path="profile" element={<Profile />} />
        <Route path="*" element={<Page title="Page not found"><Link className="link" to="/admin">Go to the overview</Link></Page>} />
      </Routes></Suspense></main>
    </div>
  );
}
