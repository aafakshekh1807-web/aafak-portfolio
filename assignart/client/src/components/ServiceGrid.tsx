import { formatPaise, servicePage } from '@assignart/shared';
import { ArrowRight } from '@phosphor-icons/react';
import type { PointerEvent } from 'react';
import { Link } from 'react-router';
import { useSite, type SiteService } from '../lib/site.ts';
import { stillOf } from '../scene/Stage.tsx';
import { Loading, LoadError } from './ui.tsx';

/** Each kind of work keeps the colour of its cover. */
const TINT: Record<string, string> = { 'practical-file': '#d9e5ff', assignment: '#e4e5ea', homework: '#ffe9b3', 'project-file': '#cfeee2', 'project-report': '#f8dbe1' };
export const tintOf = (slug: string) => TINT[slug] ?? '#dfe5ee';

/** The cover leans towards the pointer. */
const lean = (e: PointerEvent<HTMLElement>) => { if (e.pointerType !== 'mouse') return; const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 22}deg`); e.currentTarget.style.setProperty('--rx', `${((e.clientY - r.top) / r.height - 0.5) * -12}deg`); };

/** Every kind of work at a glance. The whole tile opens the order form with that work chosen. `full` adds the descriptions and leads to the service's own page. */
export default function ServiceGrid({ full, audience }: { full?: boolean; audience?: 'school' | 'college' }) {
  const { data: site, error, refetch } = useSite();
  if (error) return <LoadError error={error} retry={refetch} />;
  if (!site) return <Loading label="Loading services" />;
  const college = audience === 'college', list = site.services.filter((s) => (college ? s.forCollege : audience ? s.forSchool : true));
  return (
    <ul className={`grid gap-3 sm:gap-5 ${full ? 'sm:grid-cols-2' : 'grid-cols-2'} lg:grid-cols-3`}>
      {list.map((s) => (
        <li key={s.id} onPointerMove={lean} style={{ background: tintOf(s.slug) }} className="service stand group relative flex flex-col overflow-hidden rounded-[1.5rem] sm:rounded-[2rem]">
          <div className="p-4 pb-0 sm:p-7 sm:pb-0">
            <h3 className="text-[1.2rem] sm:text-[1.75rem]"><Link to={full && servicePage(s.slug) ? `/services/${s.slug}` : `/order?service=${s.slug}${audience ? `&for=${audience}` : ''}`} viewTransition className="after:absolute after:inset-0 after:content-['']">{!(full && servicePage(s.slug)) && <span className="sr-only">Order </span>}{s.name}</Link></h3>
            <p className="mt-1.5 text-[0.95rem] font-medium sm:text-base">{college || !s.forSchool || s.schoolMode === 'quotation' ? 'By quotation' : <>{formatPaise(s.ratePaise)} a page{s.isSample && <span className="block text-[0.9rem] font-normal sm:inline"> (sample rate)</span>}</>}</p>
            {full && <p className="mt-3">{s.description}</p>}
          </div>
          <div className="relative mt-auto h-40 sm:h-64"><img src={stillOf(s.slug)} alt="" loading="lazy" width={900} height={1000} className="service-photo absolute left-1/2 -top-2 h-[160%] w-auto max-w-none sm:-top-6" />
            <span aria-hidden className="absolute bottom-3 right-3 grid size-10 place-items-center rounded-full bg-white sm:bottom-5 sm:right-5 sm:size-12"><ArrowRight size={20} weight="bold" className="transition-transform duration-200 group-hover:translate-x-0.5" /></span></div>
        </li>
      ))}
    </ul>
  );
}
