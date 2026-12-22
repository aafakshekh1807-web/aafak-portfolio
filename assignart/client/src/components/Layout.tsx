import { List, WhatsappLogo, X } from '@phosphor-icons/react';
import { NOT_FOUND_META, PAGES } from '@assignart/shared';
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { gsap, pauseScroll, reducedMotion, ScrollTrigger, scrollToTop, useSmoothScroll } from '../lib/motion.ts';
import { chatLink, useSite } from '../lib/site.ts';
import { ButtonLink } from './ui.tsx';

export function Logo({ light }: { light?: boolean }) {
  return (
    <span className={`display flex items-center gap-2 text-[1.45rem] leading-none ${light ? 'text-white' : 'text-ink'}`}>
      <svg viewBox="0 0 64 64" className="size-9" aria-hidden><rect y="6" x="2" width="60" height="56" rx="14" fill={light ? '#1540ba' : '#0b1b4d'} /><rect x="2" y="2" width="60" height="55" rx="14" fill="#1f5eff" /><path d="M32 11 49 47H38.500l-2.200-5.500h-8.600L25.500 47H15zm0 14.500-2.900 8.500h5.800z" fill="#fff" /><circle cx="50" cy="13" r="5" fill="#ffb21a" /></svg>
      AssignArt
    </span>
  );
}

const NAV = [['/services', 'Services'], ['/pricing', 'Pricing'], ['/how-it-works', 'How it works'], ['/school', 'School'], ['/college', 'College'], ['/track', 'Track order']] as const;

function Nav() {
  const [open, setOpen] = useState(false), [hidden, setHidden] = useState(false), [solid, setSolid] = useState(false);
  const { pathname } = useLocation();
  const { data: site } = useSite();
  const light = open || (!solid && ['/pricing', '/how-it-works'].includes(pathname)); // white text over the two blue page tops
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => { pauseScroll(open); return () => pauseScroll(false); }, [open]);
  useEffect(() => {
    let last = scrollY;
    const on = () => { const y = scrollY; setSolid(y > 24); if (Math.abs(y - last) > 6) { setHidden(y > last && y > 240); last = y; } };
    on(); addEventListener('scroll', on, { passive: true });
    return () => removeEventListener('scroll', on);
  }, []);
  useEffect(() => { if (!open) return; const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false); addEventListener('keydown', esc); return () => removeEventListener('keydown', esc); }, [open]);
  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-transform duration-300 focus-within:translate-y-0 ${hidden && !open ? '-translate-y-full' : ''}`}>
      {site?.content.announcement && <p className="bg-ink px-4 py-1.5 text-center text-[0.95rem] font-semibold text-white">{site.content.announcement}</p>}
      <div className={`relative z-10 transition-colors duration-300 ${solid && !open ? 'bg-white/80 backdrop-blur-xl' : ''}`}>
        <nav aria-label="Main" className="wrap flex h-[4.5rem] items-center justify-between gap-4">
          <Link to="/" viewTransition aria-label="AssignArt home"><Logo light={light} /></Link>
          <ul className="hidden items-center gap-1 lg:flex">
            {NAV.map(([to, label]) => <li key={to}><NavLink to={to} viewTransition className={({ isActive }) => `rounded-xl px-3 py-2 font-semibold transition-colors ${isActive ? (light ? 'bg-white text-ink' : 'bg-ink text-white') : light ? 'text-white hover:bg-white/20' : 'hover:bg-white/70'}`}>{label}</NavLink></li>)}
          </ul>
          <div className="flex items-center gap-2.5">
            {pathname !== '/order' && <ButtonLink to="/order" small tone={light ? 'marigold' : 'blue'}>Order now</ButtonLink>}
            <button type="button" className={`rounded-xl p-2 lg:hidden ${light ? 'text-white' : ''}`} aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>{open ? <X size={28} weight="bold" /> : <List size={28} weight="bold" />}</button>
          </div>
        </nav>
      </div>
      {open && (
        <div id="menu" className="on-dark fixed inset-0 z-0 overflow-y-auto bg-blue px-5 pb-10 pt-28 text-white">
          <ul className="grid gap-1">{[...NAV, ['/about', 'About'], ['/contact', 'Contact']].map(([to, label], i) => (
            <li key={to} className="pop" style={{ animationDelay: `${i * 35}ms` }}><Link to={to!} viewTransition className="display block py-2 text-[2.1rem]">{label}</Link></li>))}</ul>
          <a href={chatLink(site)} target="_blank" rel="noreferrer" className="btn btn-white mt-8 w-full"><WhatsappLogo size={24} weight="fill" /> Chat on WhatsApp</a>
        </div>
      )}
    </header>
  );
}

const BLOCKS = [['A', 'bg-blue text-white'], ['s', 'bg-marigold'], ['s', 'bg-pink'], ['i', 'bg-white'], ['g', 'bg-green'], ['n', 'bg-sky'], ['A', 'bg-marigold'], ['r', 'bg-white'], ['t', 'bg-pink']] as const;

/** The wordmark as nine eraser blocks. They drop in once, then hop when touched. */
function BlockWord() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (reducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.from('[data-block]', { y: -260, rotation: () => gsap.utils.random(-50, 50), duration: 1.1, ease: 'bounce.out', stagger: { each: 0.07, from: 'random' }, scrollTrigger: { trigger: ref.current, start: 'top 88%', once: true } });
    }, ref);
    return () => ctx.revert();
  }, []);
  const hop = (e: React.PointerEvent<HTMLSpanElement>) => {
    const el = e.currentTarget;
    if (reducedMotion() || gsap.isTweening(el)) return;
    gsap.timeline().to(el, { y: '-38%', rotation: gsap.utils.random(-16, 16), duration: 0.26, ease: 'power2.out' }).to(el, { y: 0, rotation: 0, duration: 0.7, ease: 'bounce.out' });
  };
  return (
    <div ref={ref} aria-hidden className="flex select-none items-end gap-[0.6vw] overflow-hidden pt-20">
      {BLOCKS.map(([l, c], i) => <span key={i} data-block onPointerEnter={hop} onPointerDown={hop} className={`display flex aspect-[0.9] flex-1 items-center justify-center rounded-t-[1.6vw] pb-[1vw] text-[11.5vw] text-ink ${c}`}>{l}</span>)}
    </div>
  );
}

function Footer() {
  const { data: site } = useSite();
  const b = site?.business;
  const cols: [string, [string, string][]][] = [
    ['Order', [['/order', 'Order now'], ['/track', 'Track order'], ['/pricing', 'Pricing'], ['/services', 'Services']]],
    ['AssignArt', [['/about', 'About'], ['/how-it-works', 'How it works'], ['/school', 'For school'], ['/college', 'For college'], ['/faqs', 'FAQs']]],
    ['Policies', [['/privacy', 'Privacy'], ['/terms', 'Terms'], ['/refunds', 'Refunds and cancellation']]],
  ];
  return (
    <footer id="footer" className="on-dark overflow-hidden bg-ink text-white">
      <div className="wrap grid grid-cols-2 gap-x-6 gap-y-10 pt-16 md:grid-cols-[1.4fr_1fr_1fr_1fr] md:gap-12 md:pt-20">
        <div className="col-span-2 md:col-span-1"><Logo light /><p className="mt-4 max-w-xs text-pale">Smart Assignments for Smart Students.</p>
          <a href={chatLink(site)} target="_blank" rel="noreferrer" className="btn btn-white btn-sm mt-6"><WhatsappLogo size={22} weight="fill" /> {b?.phoneDisplay ?? '+91 63672 75051'}</a>
          {b?.email && <p className="mt-4"><a className="underline underline-offset-4" href={`mailto:${b.email}`}>{b.email}</a></p>}
          <p className="mt-4 text-pale">{b?.address ?? 'Jodhpur, Rajasthan'}{b?.hours && <><br />{b.hours}</>}</p></div>
        {cols.map(([title, links]) => <nav key={title} aria-label={title}><h2 className="mb-3 text-lg tracking-normal">{title}</h2><ul className="grid gap-0.5">{links.map(([to, l]) => <li key={to}><Link to={to} viewTransition className="inline-block py-1 text-pale hover:text-white hover:underline hover:underline-offset-4">{l}</Link></li>)}</ul></nav>)}
      </div>
      <p className="wrap mt-12 text-[0.95rem] text-pale">© {new Date().getFullYear()} AssignArt, Jodhpur</p>
      <BlockWord />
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
      <Footer />
      {!form && !atFooter && <a href={chatLink(site)} target="_blank" rel="noreferrer" aria-label="Chat with AssignArt on WhatsApp" className="btn fixed bottom-6 right-5 z-40 size-14 !rounded-2xl !p-0" style={{ '--face': '#17a35c', '--edge': '#0b6b3a' } as React.CSSProperties}><WhatsappLogo size={30} weight="fill" /></a>}
    </>
  );
}
