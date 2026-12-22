import { Minus, Plus } from '@phosphor-icons/react';
import { useState } from 'react';
import { Link } from 'react-router';
import { Price, useEstimate } from '../components/Calculator.tsx';
import { ButtonLink } from '../components/ui.tsx';

/** A price in two taps, on the first screen. The server works out the total, the same as in the order form. */
export default function QuickOrder() {
  const [slug, setSlug] = useState('practical-file'), [typed, setTyped] = useState('20');
  const pages = Math.min(1000, Math.max(1, Math.round(Number(typed)) || 1)), { services, service, estimate, ready } = useEstimate(slug, pages, false), b = estimate.data?.breakdown;
  if (ready && !service) return <div className="flex flex-wrap gap-3"><ButtonLink to="/order">Place an order</ButtonLink><ButtonLink to="/services" tone="white">See services</ButtonLink></div>;
  const step = (n: number) => setTyped(String(Math.min(1000, Math.max(1, pages + n)))), round = 'grid size-11 shrink-0 place-items-center rounded-full bg-wash transition-transform active:scale-95 disabled:opacity-40';
  return (
    <div className="w-full max-w-[29rem] rounded-[1.6rem] bg-white p-4 text-left shadow-[0_1px_2px_rgb(20_40_100/0.06),0_18px_50px_rgb(20_40_100/0.13)] sm:p-5">
      <div className="grid grid-cols-[1fr_auto] gap-x-3 sm:gap-x-4">
        <div className="min-w-0"><label htmlFor="quick-work" className="mb-1 block text-[0.95rem] font-medium text-soft">I need</label>
          <select id="quick-work" className="field !min-h-11 !py-1.5 font-semibold max-sm:!bg-[position:right_0.6rem_center] max-sm:!pl-2.5 max-sm:!pr-7 max-sm:!text-base" value={service?.slug ?? slug} onChange={(e) => setSlug(e.target.value)}>{services.length ? services.map((s) => <option key={s.id} value={s.slug}>{s.name}</option>) : <option value={slug}>Practical file</option>}</select></div>
        <div><label htmlFor="quick-pages" className="mb-1 block text-center text-[0.95rem] font-medium text-soft">Pages</label>
          <div className="flex items-center sm:gap-1"><button type="button" aria-label="5 pages less" disabled={pages <= 1} onClick={() => step(-5)} className={round}><Minus size={17} weight="bold" /></button>
            <input id="quick-pages" type="number" inputMode="numeric" min={1} max={1000} value={typed} onChange={(e) => setTyped(e.target.value)} onBlur={() => setTyped(String(pages))} className="bare-number num h-11 w-11 rounded-lg text-center text-xl font-semibold" />
            <button type="button" aria-label="5 pages more" onClick={() => step(5)} className={round}><Plus size={17} weight="bold" /></button></div></div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-4 border-t border-line pt-4">
        <p aria-live="polite" className="min-w-0"><span className="display block text-[2rem] leading-none">{b ? <Price paise={b.totalPaise} /> : <span className="text-soft">{estimate.error ? 'Ask us' : '₹'}</span>}</span><span className="mt-1 block text-[0.9rem] text-soft">{b ? `${b.lines[0]?.label ?? ''}${estimate.data!.isSample ? ', sample rate' : ''}` : estimate.error ? 'Price did not load' : 'Working it out'}</span></p>
        <ButtonLink to={`/order?service=${service?.slug ?? slug}&pages=${pages}`} className="shrink-0">Order now</ButtonLink>
      </div>
      <p className="mt-3 text-[0.95rem] text-soft">In college? <Link to="/order?for=college" viewTransition className="link">Ask for a quotation</Link></p>
    </div>
  );
}
