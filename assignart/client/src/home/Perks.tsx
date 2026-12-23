import { useRef, type ReactNode } from 'react';
import { Title } from '../components/ui.tsx';
import { useScene } from '../scene/useScene.ts';
import { chatLink, useSite } from '../lib/site.ts';

/** Four promises, each with a small moving 3D model. One canvas lies over all four cards. */
export default function Perks() {
  const { data: site } = useSite(), host = useRef<HTMLDivElement>(null), slots = useRef<(HTMLElement | null)[]>([]);
  const { live } = useScene(host, async (el, hooks) => (await import('../scene/perks.ts')).mountPerks(el, { slots: () => slots.current, ...hooks }));
  const cards: [string, ReactNode, string][] = [
    ['You see the total first', 'Every charge is on its own line before you order. Class 8 and Class 12 pay the same for the same pages.', 'bg-[#d9e5ff]'],
    ['Your files stay private', 'Only the signed-in AssignArt team can open what you upload.', 'bg-ink text-white'],
    ['Moved? Change the address', 'Send a new one any time before your order is out for delivery.', 'bg-[#ffe3a1]'],
    ['A person on WhatsApp', 'Ask before you order, or after.', 'bg-[#cfeee2]'],
  ];
  return (
    <section className="wrap py-20 sm:py-28">
      <Title className="mb-8 max-w-[18ch] sm:mb-12">Easy on you, start to finish.</Title>
      <div className="relative">
        <ul className="grid gap-4 md:grid-cols-2 md:gap-5">
          {cards.map(([title, body, look], i) => (
            <li key={title} className={`flex flex-col overflow-hidden rounded-[1.75rem] sm:rounded-[2.25rem] ${look}`}>
              <div ref={(el) => { slots.current[i] = el; }} className="relative m-4 mb-0 h-56 sm:h-72"><img src={`/img/perk-${i}.webp`} alt="" loading="lazy" width={900} height={700} className={`absolute inset-0 size-full object-contain transition-opacity duration-300 ${live ? 'opacity-0' : ''}`} /></div>
              <div className="flex flex-1 flex-wrap items-end justify-between gap-4 p-6 pt-3 sm:p-8 sm:pt-4"><div><h3 className="text-[1.6rem] sm:text-[1.9rem]">{title}</h3><p className={`mt-2 max-w-[42ch] text-lg ${i === 1 ? 'text-pale' : ''}`}>{body}</p></div>{i === 3 && <a href={chatLink(site)} target="_blank" rel="noreferrer" className="btn btn-ink btn-sm">Start a chat</a>}</div>
            </li>))}
        </ul>
        <div ref={host} aria-hidden className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${live ? '' : 'opacity-0'}`} />
      </div>
    </section>
  );
}
