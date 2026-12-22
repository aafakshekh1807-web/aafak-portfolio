import { ArrowRight } from '@phosphor-icons/react';
import { formatPaise } from '@assignart/shared';
import { useState } from 'react';
import { useSite, type SiteService } from '../lib/site.ts';
import { ButtonLink, Loading, LoadError } from '../components/ui.tsx';

export const BOOKS = [
  { bg: 'bg-blue text-white', edge: '#1540ba', btn: 'white' }, { bg: 'bg-marigold', edge: '#cf8500', btn: 'ink' }, { bg: 'bg-pink', edge: '#d1366a', btn: 'ink' },
  { bg: 'bg-green', edge: '#12966a', btn: 'ink' }, { bg: 'bg-indigo text-white', edge: '#1d2f94', btn: 'white' }, { bg: 'bg-sky', edge: '#3f86de', btn: 'ink' },
] as const;

export function priceLabel(s: SiteService): string {
  if (!s.forSchool || s.schoolMode === 'quotation') return 'Priced by quotation';
  return `${formatPaise(s.ratePaise)} a page${s.isSample ? ' (sample rate)' : ''}, from ${s.minPages} ${s.minPages === 1 ? 'page' : 'pages'}`;
}

/** Services as books on a shelf. Opening one closes the last. */
export default function Shelf() {
  const { data: site, error, refetch } = useSite();
  const [open, setOpen] = useState(0);
  if (error) return <LoadError error={error} retry={refetch} />;
  if (!site) return <Loading label="Loading services" />;
  return (
    <div>
      <ul className="flex flex-col gap-3 lg:h-[29rem] lg:flex-row lg:items-end lg:gap-2">
        {site.services.map((s, i) => {
          const b = BOOKS[i % BOOKS.length]!, on = i === open;
          return (
            <li key={s.id} className={`relative overflow-hidden rounded-2xl transition-[flex-grow,height] duration-500 ease-out lg:min-w-0 lg:basis-0 lg:rounded-b-md ${b.bg} ${on ? 'lg:h-full lg:grow-[6]' : 'lg:grow'} `}
              style={{ boxShadow: `inset 0 -8px 0 ${b.edge}`, ...(on ? {} : { ['--h' as string]: `${[88, 95, 82, 91, 86, 97][i % 6]}%` }) }} data-book={on ? 'open' : 'closed'}>
              <h3 className="lg:h-full">
                <button type="button" aria-expanded={on} aria-controls={`book-${s.slug}`} onClick={() => setOpen(i)} onPointerEnter={(e) => { if (e.pointerType === 'mouse' && innerWidth >= 1024) setOpen(i); }}
                  className={`display flex w-full items-center justify-between px-6 text-left text-2xl lg:h-full ${on ? 'pt-6 lg:pointer-events-none lg:items-start lg:pt-8 lg:text-5xl' : 'py-5 lg:items-end lg:justify-center lg:px-0 lg:pb-9'}`}>
                  <span className={on ? '' : 'lg:rotate-180 lg:whitespace-nowrap lg:[writing-mode:vertical-rl]'}>{s.name}</span>
                </button>
              </h3>
              <div id={`book-${s.slug}`} hidden={!on} className="pop px-6 pb-9 pt-3 lg:absolute lg:bottom-0 lg:left-0 lg:w-[32rem] lg:max-w-full">
                <p className="lead max-w-[42ch]">{s.description}</p>
                <p className="mt-3 font-bold">{priceLabel(s)}</p>
                <ButtonLink to={`/order?service=${s.slug}`} tone={b.btn} small className="mt-5">Order {s.name.toLowerCase()} <ArrowRight size={18} weight="bold" /></ButtonLink>
              </div>
            </li>
          );
        })}
      </ul>
      <div aria-hidden className="hidden h-4 rounded-b-xl bg-ink lg:block" />
    </div>
  );
}
