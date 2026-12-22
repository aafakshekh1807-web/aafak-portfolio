import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { formatPaise, type PriceBreakdown } from '@assignart/shared';
import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api.ts';
import { gsap, reducedMotion } from '../lib/motion.ts';
import { useSite } from '../lib/site.ts';
import Stage from '../scene/Stage.tsx';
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

const week = () => new Date(Date.now() + 7 * 86_400_000).toISOString();

/** The server's price for school work, asked for once the visitor stops changing the numbers. */
export function useEstimate(slug: string, pages: number, material: boolean) {
  const { data: site, error, refetch } = useSite();
  const services = (site?.services ?? []).filter((s) => s.forSchool && s.schoolMode === 'per_page');
  const [asked, setAsked] = useState(pages), [deadline] = useState(week);
  useEffect(() => { const t = setTimeout(() => setAsked(pages), 160); return () => clearTimeout(t); }, [pages]);
  const service = services.find((s) => s.slug === slug) ?? services[0];
  const estimate = useQuery({
    queryKey: ['estimate', service?.id, asked, material], enabled: Boolean(service), placeholderData: keepPreviousData, staleTime: 60_000,
    queryFn: ({ signal }) => api<{ breakdown: PriceBreakdown | null; isSample: boolean }>('/pricing/estimate', { signal, body: { serviceId: service!.id, audience: 'school', pages: asked, quantity: 1, deadline, materialBy: material ? 'assignart' : 'student', chargeIds: [], deliveryMethod: 'delivery' } }),
  });
  return { services, service, estimate, ready: Boolean(site), error, refetch };
}

export function Calculator({ start = 'practical-file' }: { start?: string }) {
  const [slug, setSlug] = useState(start), [pages, setPages] = useState(20), [material, setMaterial] = useState(false);
  const { services, service, estimate, ready, error, refetch } = useEstimate(slug, pages, material);
  if (error) return <LoadError error={error} retry={refetch} />;
  if (ready && !service) return <div className="tile p-7"><h3 className="text-2xl">Every order gets its own quotation right now</h3><p className="mt-2 text-soft">Send us your brief and we will reply with a price. You pay only if you accept it.</p><ButtonLink to="/order" className="mt-6">Send your brief</ButtonLink></div>;
  const b = estimate.data?.breakdown;
  return (
    <div className="grid items-center gap-8 lg:grid-cols-[1fr_1.1fr]">
      <Stage slug={service?.slug ?? 'practical-file'} pages={pages} className="h-[22rem] sm:h-[30rem] lg:h-[36rem]" />
      <div className="tile p-5 text-ink sm:p-8">
        <fieldset><legend className="mb-2.5 font-semibold">Type of work</legend>
          <div className="flex flex-wrap gap-2">{services.map((s) => <button key={s.id} type="button" aria-pressed={s === service} onClick={() => setSlug(s.slug)} className={`min-h-11 rounded-full border px-4 py-1.5 font-medium transition-colors ${s === service ? 'border-ink bg-ink text-white' : 'border-[#c7c7cc] hover:border-ink'}`}>{s.name}</button>)}</div>
        </fieldset>
        <div className="mt-6 flex items-end justify-between"><label htmlFor="calc-pages" className="font-semibold">Pages</label><output htmlFor="calc-pages" className="display num text-4xl">{pages}</output></div>
        <input id="calc-pages" type="range" className="slider" min={1} max={100} value={pages} onChange={(e) => setPages(+e.target.value)} style={{ '--fill': `${((pages - 1) / 99) * 100}%` } as React.CSSProperties} />
        <label className="mt-3 flex items-center gap-3 py-1.5"><input type="checkbox" checked={material} onChange={(e) => setMaterial(e.target.checked)} className="size-5 accent-blue" />AssignArt brings the sheets and materials</label>
        <div className="mt-5 min-h-44 border-t border-line pt-5" aria-live="polite">
          {estimate.error ? <LoadError error={estimate.error} retry={estimate.refetch} /> : b && <>
            <PriceLines b={b} />
            <div className="mt-4 flex flex-wrap items-end justify-between gap-4"><div><p className="text-soft">Estimated total</p><p className="display text-5xl"><Price paise={b.totalPaise} /></p></div><ButtonLink to={`/order?service=${service!.slug}&pages=${pages}`}>Order this</ButtonLink></div>
            {estimate.data!.isSample && <p className="mt-4 rounded-xl bg-marigold-wash px-3.5 py-2.5 text-[0.95rem]"><strong>Sample rate.</strong> Final prices are set before launch.</p>}
          </>}
        </div>
      </div>
    </div>
  );
}
