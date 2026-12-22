import { CaretLeft, CaretRight, CheckCircle, FileDoc, FileJpg, FilePdf, MapPin } from '@phosphor-icons/react';
import { formatPaise } from '@assignart/shared';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useSite } from '../lib/site.ts';

const TRACK = ['Order received', 'Confirmed', 'Work in progress', 'Quality check', 'Out for delivery'];
const Panel = ({ children }: { children: ReactNode }) => <div className="rounded-2xl bg-white px-4 py-1.5 shadow-[0_1px_2px_rgb(0_0_0/0.05),0_12px_32px_rgb(0_0_0/0.06)]">{children}</div>;

const Brief = () => <Panel>{([[FilePdf, 'Question paper', 'PDF'], [FileJpg, 'Class notes', 'Photo'], [FileDoc, 'College format', 'Word']] as const).map(([I, n, k]) => <p key={n} className="flex items-center gap-3 border-b border-line py-3 last:border-0"><I size={28} weight="light" className="shrink-0 text-blue" /><span className="font-medium">{n}</span><span className="ml-auto text-soft">{k}</span></p>)}</Panel>;
function PriceCard() {
  const { data: site } = useSite(), s = site?.services.find((x) => x.forSchool && x.schoolMode === 'per_page');
  const rows: [string, string][] = s ? [[s.name, ''], ['24 pages', `24 × ${formatPaise(s.ratePaise)}`], ['Total', formatPaise(s.ratePaise * Math.max(24, s.minPages))]] : [['Your brief', 'Read'], ['Every part', 'Listed'], ['Your answer', 'Yes or no']];
  return <Panel>{rows.map(([a, b], i) => <p key={a} className={`flex items-baseline justify-between border-b border-line py-3 last:border-0 ${s && i === 2 ? 'display text-[1.7rem]' : ''}`}><span className={i < 2 && b ? 'text-soft' : 'font-medium'}>{a}</span><span className="num">{b}</span></p>)}{s?.isSample && <p className="pb-3 text-[0.9rem] text-soft">Sample rate</p>}</Panel>;
}
const Progress = () => <Panel><ul>{TRACK.map((t, i) => <li key={t} className={`flex items-center gap-3 py-2 ${i === 2 ? 'font-semibold' : i > 2 ? 'text-soft' : ''}`}>{i < 2 ? <CheckCircle size={24} weight="fill" className="text-blue" /> : <span className={`mx-0.5 size-5 rounded-full border-2 ${i === 2 ? 'border-blue bg-[radial-gradient(#1a4fe0_40%,#fff_45%)]' : 'border-line'}`} />}{t}</li>)}</ul></Panel>;
function Area() {
  const { data: site } = useSite();
  return <div className="relative grid h-52 place-items-center">{[13, 9.200, 5.400].map((r, i) => <span key={r} className="absolute rounded-full border border-blue/30 bg-blue/5" style={{ width: `${r}rem`, height: `${r}rem`, opacity: 0.55 + i * 0.2 }} />)}<MapPin size={46} weight="fill" className="relative -mt-8 text-blue" />{site && <span className="absolute bottom-2 rounded-full bg-white px-3 py-1 text-[0.95rem] font-medium shadow-[0_4px_16px_rgb(0_0_0/0.1)]">{site.serviceArea.radiusKm} km around {site.serviceArea.label.split(',')[0]}</span>}</div>;
}

const STEPS = [
  { title: 'Send the brief', body: 'Pick the work, add the pages and deadline, and upload your question paper or notes.', Art: Brief, tint: '#d9e5ff' },
  { title: 'See the price', body: 'School work is priced on the spot. College work gets a quotation, and you decide.', Art: PriceCard, tint: '#ffe9b3' },
  { title: 'We make it', body: 'Your file moves from work in progress to quality check. You can follow each step.', Art: Progress, tint: '#cfeee2' },
  { title: 'It reaches you', body: 'Delivered in and around Jodhpur, or collect it yourself if you prefer.', Art: Area, tint: '#f8dbe1' },
];

/** Four cards in a row that swipe on a phone and move with the arrows on a computer. */
export default function Steps() {
  const row = useRef<HTMLOListElement>(null), [edge, setEdge] = useState({ start: true, end: false });
  useEffect(() => {
    const el = row.current!, on = () => setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft > el.scrollWidth - el.clientWidth - 8 });
    on(); el.addEventListener('scroll', on, { passive: true }); const ro = new ResizeObserver(on); ro.observe(el);
    return () => { el.removeEventListener('scroll', on); ro.disconnect(); };
  }, []);
  const move = (d: number) => { const el = row.current!; el.scrollBy({ left: d * ((el.firstElementChild as HTMLElement).offsetWidth + 20), behavior: 'smooth' }); };
  return (
    <div>
      <ol ref={row} tabIndex={0} aria-label="Steps" className="snap lg:mx-auto lg:grid lg:w-[min(100%-2.5rem,70rem)] lg:grid-cols-4 lg:gap-4 lg:overflow-visible lg:!px-0">
        {STEPS.map(({ title, body, Art, tint }, i) => (
          <li key={title} style={{ background: tint }} className="flex min-h-[27rem] w-[min(20rem,80vw)] flex-col justify-between rounded-[1.75rem] p-5 pt-6 lg:w-auto">
            <div><h3 className="text-[1.55rem]"><span className="mb-4 grid size-10 place-items-center rounded-full bg-ink text-lg tracking-normal text-white">{i + 1}</span>{title}</h3><p className="mt-2.5">{body}</p></div>
            <div aria-hidden className="mt-8"><Art /></div>
          </li>
        ))}
      </ol>
      <div className={`wrap mt-6 flex justify-end gap-2.5 lg:hidden ${edge.start && edge.end ? 'invisible' : ''}`}>{([[-1, 'Previous step', CaretLeft, edge.start], [1, 'Next step', CaretRight, edge.end]] as const).map(([d, l, I, off]) => <button key={l} type="button" aria-label={l} disabled={off} onClick={() => move(d)} className="grid size-11 place-items-center rounded-full bg-pale transition-[transform,opacity] active:scale-95 disabled:cursor-default disabled:opacity-40"><I size={20} weight="bold" /></button>)}</div>
    </div>
  );
}
