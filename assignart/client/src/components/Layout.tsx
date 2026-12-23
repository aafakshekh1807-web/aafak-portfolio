import { House, List, Package, Plus, Tag, WhatsappLogo, X } from '@phosphor-icons/react';
import { NOT_FOUND_META, PAGES } from '@assignart/shared';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { pauseScroll, ScrollTrigger, scrollToTop, useSmoothScroll } from '../lib/motion.ts';
import { chatLink, useSite } from '../lib/site.ts';
import { ButtonLink } from './ui.tsx';

export function Logo({ light }: { light?: boolean }) {
  return (
    <span className={`flex items-center gap-2 text-[1.2rem] font-semibold leading-none tracking-[-0.035em] ${light ? 'text-white' : ''}`}>
      <svg viewBox="0 0 64 64" className="size-7" aria-hidden><rect width="64" height="64" rx="15" fill="#1a4fe0" /><path d="M32 13 50 51H39.200l-2.300-5.900h-9.800L24.800 51H14zm0 14.800-3.100 9.200h6.200z" fill="#fff" /></svg>
      AssignArt
    </span>
  );
}

const NAV = [['/services', 'Services'], ['/pricing', 'Pricing'], ['/how-it-works', 'How it works'], ['/school', 'School'], ['/college', 'College'], ['/track', 'Track order']] as const;

function Nav() {
  const [open, setOpen] = useState(false), [hidden, setHidden] = useState(false), [dark, setDark] = useState(false);
  const { pathname } = useLocation();
  const { data: site } = useSite();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => { pauseScroll(open); return () => pauseScroll(false); }, [open]);
  useEffect(() => {
    let last = scrollY;
    const on = () => {
      const y = scrollY; setDark([...document.querySelectorAll('[data-nav="dark"]')].some((el) => { const r = el.getBoundingClientRect(); return r.top <= 28 && r.bottom > 28; })); if (Math.abs(y - last) > 6) { setHidden(y > last && y > 240); last = y; }
    };
    on(); addEventListener('scroll', on, { passive: true });
    return () => removeEventListener('scroll', on);
  }, [pathname]);
  useEffect(() => { if (!open) return; const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false); addEventListener('keydown', esc); return () => removeEventListener('keydown', esc); }, [open]);
  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-transform duration-300 focus-within:translate-y-0 ${hidden && !open ? '-translate-y-full' : ''}`}>
      {site?.content.announcement && <p className="bg-ink px-4 py-1.5 text-center text-[0.95rem] font-semibold text-white">{site.content.announcement}</p>}
      <div className={`relative z-10 ${open ? 'bg-white' : 'bar'}`} data-dark={dark && !open}>
        <nav aria-label="Main" className="wrap flex h-14 items-center justify-between gap-4">
          <Link to="/" viewTransition aria-label="AssignArt home"><Logo /></Link>
          <ul className="hidden items-center gap-1 lg:flex">
            {NAV.map(([to, label]) => <li key={to}><NavLink to={to} viewTransition className={({ isActive }) => `rounded-full px-3.5 py-2 text-[0.95rem] transition-opacity ${isActive ? 'font-semibold' : 'opacity-75 hover:opacity-100'}`}>{label}</NavLink></li>)}
          </ul>
          <div className="flex items-center gap-1.5">
            {pathname !== '/order' && <ButtonLink to="/order" small className={`!min-h-9 !px-4 ${pathname.startsWith('/order') || pathname === '/track' ? '' : 'max-lg:!hidden'}`}>Order now</ButtonLink>}
            <button type="button" className="-mr-2 grid size-11 place-items-center lg:hidden" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>{open ? <X size={24} /> : <List size={24} />}</button>
          </div>
        </nav>
      </div>
      {open && (
        <div id="menu" className="fixed inset-0 z-0 overflow-y-auto bg-white px-5 pb-10 pt-24">
          <ul className="grid gap-1">{[...NAV, ['/about', 'About'], ['/contact', 'Contact']].map(([to, label], i) => (
            <li key={to} className="pop" style={{ animationDelay: `${i * 30}ms` }}><Link to={to!} viewTransition className="display block py-2 text-[1.9rem]">{label}</Link></li>))}</ul>
          <a href={chatLink(site)} target="_blank" rel="noreferrer" className="btn btn-white mt-8 w-full"><WhatsappLogo size={22} weight="fill" /> Chat on WhatsApp</a>
        </div>
      )}
    </header>
  );
}

/** On a phone the main places stay under the thumb, like in an app. */
function TabBar() {
  const { pathname } = useLocation(), { data: site } = useSite();
  const tab = 'flex h-14 flex-col items-center justify-center gap-0.5 text-[0.75rem] font-medium';
  const link = (to: string, label: string, I: typeof House) => { const on = pathname === to; return <li><Link to={to} viewTransition aria-current={on ? 'page' : undefined} className={`${tab} ${on ? 'text-blue' : 'text-soft'}`}><I size={24} weight={on ? 'fill' : 'regular'} />{label}</Link></li>; };
  return (
    <nav aria-label="Quick links" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto grid max-w-lg grid-cols-5 items-center px-1">
        {link('/', 'Home', House)}{link('/pricing', 'Prices', Tag)}
        <li><Link to="/order" viewTransition className="group flex h-14 flex-col items-center justify-center gap-0.5 text-[0.75rem] font-semibold text-blue"><span className="grid h-7 w-12 place-items-center rounded-full bg-blue text-white transition-transform group-active:scale-95"><Plus size={18} weight="bold" /></span>Order</Link></li>
        {link('/track', 'Track', Package)}
        <li><a href={chatLink(site)} target="_blank" rel="noreferrer" className={`${tab} text-[#0f6d3c]`}><WhatsappLogo size={24} weight="fill" />Chat</a></li>
      </ul>
    </nav>
  );
}

function Footer({ bar, focus }: { bar: boolean; focus: boolean }) {
  const { data: site } = useSite();
  const b = site?.business;
  const cols: [string, [string, string][]][] = [
    ['Services', [...PAGES.filter((p) => p.service && (!site || site.services.some((s) => s.slug === p.service))).map((p): [string, string] => [p.path, p.name]), ['/services', 'All services']]],
    ['Order', [['/order', 'Order now'], ['/track', 'Track order'], ['/pricing', 'Pricing'], ['/how-it-works', 'How it works'], ['/contact', 'Contact']]],
    ['AssignArt', [['/about', 'About'], ['/school', 'For school'], ['/college', 'For college'], ['/guides', 'Free guides'], ['/faqs', 'FAQs']]],
    ['Policies', [['/privacy', 'Privacy'], ['/terms', 'Terms'], ['/refunds', 'Refunds and cancellation']]],
  ];
  return (
    <footer id="footer" className={`bg-wash text-[0.95rem] ${bar ? 'max-lg:pb-16' : ''} ${focus ? 'max-lg:hidden' : ''}`}>
      <div className="wrap grid grid-cols-2 gap-x-6 gap-y-10 pt-16 md:grid-cols-4 lg:grid-cols-[1.7fr_1fr_1fr_1fr_1fr] lg:gap-10">
        <div className="col-span-2 md:col-span-4 lg:col-span-1"><Logo /><p className="mt-4 text-soft">Smart Assignments for Smart Students.</p>
          <a href={chatLink(site)} target="_blank" rel="noreferrer" className="btn btn-white btn-sm mt-5"><WhatsappLogo size={20} weight="fill" /> {b?.phoneDisplay ?? '+91 63672 75051'}</a>
          {b?.email && <p className="mt-4"><a className="link" href={`mailto:${b.email}`}>{b.email}</a></p>}</div>
        {cols.map(([title, links]) => <nav key={title} aria-label={title}><h2 className="mb-2 text-[0.95rem] tracking-normal">{title}</h2><ul>{links.map(([to, l]) => <li key={to}><Link to={to} viewTransition className="inline-block py-1.5 text-soft hover:text-ink hover:underline hover:underline-offset-4">{l}</Link></li>)}</ul></nav>)}
      </div>
      <div className="wrap mt-12 flex flex-wrap justify-between gap-x-8 gap-y-1 border-t border-line py-6 text-soft"><p>© {new Date().getFullYear()} AssignArt</p><p>{b?.address ?? 'Jodhpur, Rajasthan'}{b?.hours && `. ${b.hours}`}</p></div>
    </footer>
  );
}

export function useMeta() {
  const { pathname } = useLocation();
  useEffect(() => {
    const m = PAGES.find((p) => p.path === (pathname.replace(/\/+$/, '') || '/')) ?? (pathname.startsWith('/order/') ? { title: 'Your order | AssignArt', description: '' } : NOT_FOUND_META);
    document.title = m.title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', m.description);
  }, [pathname]);
}

export default function Layout() {
  const { pathname, hash } = useLocation();
  const { data: site } = useSite();
  const first = useRef(true), [atFooter, setAtFooter] = useState(false);
  useEffect(() => { const o = new IntersectionObserver(([e]) => setAtFooter(e!.isIntersecting), { rootMargin: '0px 0px -90px' }); o.observe(document.getElementById('footer')!); return () => o.disconnect(); }, []);
  const form = pathname.startsWith('/order') || pathname === '/track';
  useSmoothScroll(!form);
  useMeta();
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!hash) scrollToTop();
    ScrollTrigger.refresh();
    document.getElementById('main')?.focus({ preventScroll: true });
  }, [pathname, hash]);
  return (
    <>
      <a href="#main" className="btn btn-ink btn-sm fixed left-4 top-3 z-[60] -translate-y-24 focus:translate-y-0">Skip to content</a>
      <Nav />
      <main id="main" tabIndex={-1} className="outline-none"><Outlet /></main>
      <Footer bar={!form} focus={pathname === '/order'} />
      {!form && <TabBar />}
      {!form && !atFooter && <a href={chatLink(site)} target="_blank" rel="noreferrer" aria-label="Chat with AssignArt on WhatsApp" className="btn fixed bottom-5 right-5 z-40 size-13 max-lg:!hidden !p-0 shadow-[0_6px_24px_rgb(0_0_0/0.18)]" style={{ '--face': '#17874d', '--over': '#0f6d3c' } as React.CSSProperties}><WhatsappLogo size={27} weight="fill" /></a>}
    </>
  );
}
