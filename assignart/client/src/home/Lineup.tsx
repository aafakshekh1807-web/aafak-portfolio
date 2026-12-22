import { formatPaise } from '@assignart/shared';
import { useState } from 'react';
import { ButtonLink, Loading, LoadError } from '../components/ui.tsx';
import { useSite, type SiteService } from '../lib/site.ts';
import Stage from '../scene/Stage.tsx';

export function priceLabel(s: SiteService): string {
  if (!s.forSchool || s.schoolMode === 'quotation') return 'Priced by quotation';
  return `${formatPaise(s.ratePaise)} a page${s.isSample ? ' (sample rate)' : ''}, from ${s.minPages} ${s.minPages === 1 ? 'page' : 'pages'}`;
}

/** Pick a kind of work and the file on the stand becomes it. */
export default function Lineup() {
  const { data: site, error, refetch } = useSite(), [picked, setPicked] = useState<number | null>(null);
  if (error) return <LoadError error={error} retry={refetch} />;
  if (!site) return <Loading label="Loading services" />;
  const open = picked ?? Math.max(0, site.services.findIndex((s) => s.slug === 'practical-file')), on = site.services[open]!;
  return (
    <div className="grid overflow-hidden rounded-[2rem] bg-wash lg:grid-cols-[1fr_1.15fr]">
      <div className="lg:order-2"><Stage slug={on.slug} className="h-[24rem] sm:h-[32rem] lg:h-full lg:min-h-[42rem]" /></div>
      <ul className="self-center px-6 pb-8 sm:px-10 lg:py-14 lg:pl-14">
        {site.services.map((s, i) => (
          <li key={s.id} className="border-b border-line last:border-0">
            <h3><button type="button" aria-expanded={i === open} aria-controls={`kind-${s.slug}`} onClick={() => setPicked(i)} className={`w-full py-4 text-left text-[1.6rem] font-semibold leading-tight tracking-[-0.03em] transition-colors sm:text-[1.9rem] ${i === open ? '' : 'text-[#76767c] hover:text-ink'}`}>{s.name}</button></h3>
            <div id={`kind-${s.slug}`} className={`grid transition-[grid-template-rows] duration-400 ease-out ${i === open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}><div inert={i !== open} className="min-h-0 overflow-hidden">
              <p className="max-w-[42ch] text-soft">{s.description}</p><p className="mt-2 font-medium">{priceLabel(s)}</p>
              <ButtonLink to={`/order?service=${s.slug}`} small className="mb-7 mt-4">Order {s.name.toLowerCase()}</ButtonLink>
            </div></div>
          </li>
        ))}
      </ul>
    </div>
  );
}
