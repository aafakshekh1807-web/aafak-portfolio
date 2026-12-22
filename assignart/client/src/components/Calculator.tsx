import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { formatPaise, type PriceBreakdown } from '@assignart/shared';
import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.ts';
import { gsap, reducedMotion } from '../lib/motion.ts';
import { useSite } from '../lib/site.ts';
import { ButtonLink, LoadError } from './ui.tsx';

export function Price({ paise }: { paise: number }) {
  const ref = useRef<HTMLSpanElement>(null), shown = useRef(paise);
  useEffect(() => {
    const el = ref.current!;
    if (reducedMotion()) { shown.current = paise; el.textContent = formatPaise(paise); return; }
    const s = { v: shown.current };
    const t = gsap.to(s, { v: paise, duration: 0.45, ease: 'power3.out', onUpdate: () => { shown.current = s.v; el.textContent = formatPaise(Math.round(s.v / 100) * 100); }, onComplete: () => { el.textContent = formatPaise(paise); } });
    return () => { t.kill(); };
  }, [paise]);
  return <><span aria-hidden ref={ref} className="num">{formatPaise(paise)}</span><span className="sr-only">{formatPaise(paise)}</span></>;
}

export function PriceLines({ b }: { b: PriceBreakdown }) {
  return (
    <dl className="grid gap-1.5">
      {b.lines.map((l, i) => <div key={i} className="flex justify-between gap-6"><dt className="text-soft">{l.label}</dt><dd className="num font-semibold">{l.amountPaise < 0 ? '−' : ''}{formatPaise(Math.abs(l.amountPaise))}</dd></div>)}
    </dl>
  );
}

/** A pile of sheets that grows with the page count. */
function Stack({ pages, color }: { pages: number; color: string }) {
  const sheets = Math.min(30, Math.max(3, Math.round(pages / 2.5)));
  return (
    <div aria-hidden className="pointer-events-none relative mx-auto h-72 w-64 [perspective:1100px]">
      <div className="absolute left-1/2 top-[58%] h-56 w-40 [transform-style:preserve-3d]" style={{ transform: 'translate(-50%,-50%) rotateX(58deg) rotateZ(-36deg)' }}>
        {Array.from({ length: 31 }, (_, i) => {
          const on = i <= sheets, top = i === sheets;
          return <div key={i} className="absolute inset-0 rounded-md border border-[#c9d8f3] transition-[transform,opacity] duration-500 ease-spring"
            style={{ transform: `translateZ(${on ? i * 5 : i * 5 + 90}px) rotate(${i === 0 ? 0 : ((i * 37) % 7) - 3}deg)`, opacity: on ? 1 : 0, transitionDelay: `${Math.min(i, 12) * 8}ms`,
              background: i === 0 ? color : top ? 'repeating-linear-gradient(#fff 0 13px, #a9d0ff 13px 15px)' : '#fff', boxShadow: i === 0 ? '18px 18px 30px rgb(11 27 77 / .28)' : undefined }} />;
        })}
      </div>
    </div>
  );
}

const week = () => new Date(Date.now() + 7 * 86_400_000).toISOString();

export function Calculator({ showStack = true }: { showStack?: boolean }) {
  const { data: site, error, refetch } = useSite();
  const services = (site?.services ?? []).filter((s) => s.forSchool && s.schoolMode === 'per_page');
  const [slug, setSlug] = useState(''), [pages, setPages] = useState(20), [material, setMaterial] = useState(false), [asked, setAsked] = useState(20);
  const [deadline] = useState(week);
  useEffect(() => { const t = setTimeout(() => setAsked(pages), 160); return () => clearTimeout(t); }, [pages]);
  const service = services.find((s) => s.slug === slug) ?? services[0];
  const estimate = useQuery({
    queryKey: ['estimate', service?.id, asked, material], enabled: Boolean(service), placeholderData: keepPreviousData, staleTime: 60_000,
    queryFn: ({ signal }) => api<{ breakdown: PriceBreakdown | null; isSample: boolean }>('/pricing/estimate', { signal, body: { serviceId: service!.id, audience: 'school', pages: asked, quantity: 1, deadline, materialBy: material ? 'assignart' : 'student', chargeIds: [], deliveryMethod: 'delivery' } }),
  });
  if (error) return <LoadError error={error} retry={refetch} />;
  if (site && !service) return <div className="tile p-7"><h3 className="text-2xl">Every order gets its own quotation right now</h3><p className="mt-2 text-soft">Send us your brief and we will reply with a price. You pay only if you accept it.</p><ButtonLink to="/order" className="mt-6">Send your brief</ButtonLink></div>;
  const b = estimate.data?.breakdown;
  return (
    <div className={`grid items-center gap-8 ${showStack ? 'lg:grid-cols-[1fr_17rem]' : ''}`}>
      <div className="tile p-5 text-ink sm:p-8">
        <fieldset><legend className="mb-2.5 font-semibold">Type of work</legend>
          <div className="flex flex-wrap gap-2">{services.map((s) => <button key={s.id} type="button" aria-pressed={s === service} onClick={() => setSlug(s.slug)} className={`min-h-11 rounded-xl border-2 px-3.5 py-1.5 font-semibold transition-colors ${s === service ? 'border-ink bg-ink text-white' : 'border-line hover:border-ink'}`}>{s.name}</button>)}</div>
        </fieldset>
        <div className="mt-6 flex items-end justify-between"><label htmlFor="calc-pages" className="font-semibold">Pages</label><output htmlFor="calc-pages" className="display num text-4xl">{pages}</output></div>
        <input id="calc-pages" type="range" className="slider" min={1} max={100} value={pages} onChange={(e) => setPages(+e.target.value)} style={{ '--fill': `${((pages - 1) / 99) * 100}%` } as React.CSSProperties} />
        <label className="mt-3 flex items-center gap-3 py-1.5"><input type="checkbox" checked={material} onChange={(e) => setMaterial(e.target.checked)} className="size-5 accent-blue" />AssignArt brings the sheets and materials</label>
        <div className="mt-5 min-h-44 border-t-2 border-dashed border-line pt-5" aria-live="polite">
          {estimate.error ? <LoadError error={estimate.error} retry={estimate.refetch} /> : b && <>
            <PriceLines b={b} />
            <div className="mt-4 flex flex-wrap items-end justify-between gap-4"><div><p className="text-soft">Estimated total</p><p className="display text-5xl"><Price paise={b.totalPaise} /></p></div><ButtonLink to={`/order?service=${service!.slug}&pages=${pages}`}>Order this</ButtonLink></div>
            {estimate.data!.isSample && <p className="mt-4 rounded-xl bg-marigold-wash px-3.5 py-2.5 text-[0.95rem]"><strong>Sample rate.</strong> Final prices are set before launch.</p>}
          </>}
        </div>
      </div>
      {showStack && <Stack pages={pages} color="#1f5eff" />}
    </div>
  );
}
