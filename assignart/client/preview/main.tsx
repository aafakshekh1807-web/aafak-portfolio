/** Entry for the shareable preview: the real website, with backend.ts in place of the server. */
import '../src/styles.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { ApiError } from '../src/lib/api.ts';
import { setAccess } from '../src/order/access.ts';
import { routes } from '../src/routes.tsx';
import { installBackend, samples } from './backend.ts';

installBackend();
// A sandboxed frame may refuse storage. Keep the same calls working in memory.
try { sessionStorage.setItem('preview', '1'); } catch {
  const m = new Map<string, string>();
  Object.defineProperty(window, 'sessionStorage', { value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } });
}
const client = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry: (n, e) => n < 2 && !(e instanceof ApiError && e.status >= 400 && e.status < 500) } } });
const router = createMemoryRouter(routes);
let say: (s: string) => void = () => {};

/** Links that would leave the preview or reach a sample phone number explain themselves instead. */
document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest?.('a'), href = a?.getAttribute('href') ?? '';
  const why = href.startsWith('/api/') ? 'Downloads work on the real site, not in this preview.' : href.startsWith('upi:') ? 'On the real site this opens your UPI app.' : /^(tel:|https:\/\/wa\.me\/)(\+?91)?90000000/.test(href) ? 'This is a sample student, so there is no one to contact.' : '';
  if (why) { e.preventDefault(); e.stopPropagation(); say(why); return; }
  if (a?.target === '_blank' && href.startsWith('/')) { e.preventDefault(); e.stopPropagation(); void router.navigate(href); }
}, true);

function Bar() {
  const [open, setOpen] = useState(false), [msg, setMsg] = useState(''), [path, setPath] = useState('/');
  useEffect(() => router.subscribe((s) => setPath(s.location.pathname)), []);
  useEffect(() => { say = setMsg; }, []);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(''), 4500); return () => clearTimeout(t); }, [msg]);
  const go = (to: string) => { setOpen(false); void router.navigate(to); };
  const track = (i: number) => { const s = samples.filter((x) => x.phone.startsWith('90000000'))[i]!; setAccess({ ref: s.ref, token: s.ref }); setOpen(false); void router.navigate('/').then(() => setTimeout(() => go('/track'), 150)); }; // leave first, so the tracking page starts fresh
  const item = 'block w-full rounded-xl px-3 py-2.5 text-left font-medium hover:bg-wash';
  return (
    <div className="fixed bottom-4 left-4 max-lg:bottom-[5.2rem] z-[70] max-w-[calc(100vw-7rem)]">
      {msg && <p role="status" className="mb-3 max-w-sm rounded-2xl bg-ink px-4 py-3 font-semibold text-white shadow-xl">{msg}</p>}
      {open && <div className="mb-3 w-72 max-w-full rounded-2xl bg-white p-2 ring-1 ring-black/10 shadow-xl">
        <button type="button" className={item} onClick={() => go('/')}>Website</button><button type="button" className={item} onClick={() => go('/order')}>Place a test order</button>
        <button type="button" className={item} onClick={() => track(1)}>Track an order in progress</button><button type="button" className={item} onClick={() => track(3)}>Answer a college quotation</button><button type="button" className={item} onClick={() => go('/admin')}>Admin dashboard</button>
        <p className="px-3 py-2 text-[0.95rem] text-soft">Orders, students and prices here are samples. Nothing is sent, saved or charged. Reloading starts again.</p></div>}
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="min-h-11 rounded-full bg-ink px-5 font-medium text-white shadow-[0_6px_24px_rgb(0_0_0/0.25)] ring-1 ring-white/25">{open ? 'Close' : path.startsWith('/admin') ? 'Preview: admin' : 'Preview menu'}</button>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<><QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider><Bar /></>);
