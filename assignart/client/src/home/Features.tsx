import { CheckCircle, FileDoc, FileJpg, FilePdf, LockKey, MapPin, WhatsappLogo } from '@phosphor-icons/react';
import { useRef, type ReactNode } from 'react';
import { chatLink, useSite } from '../lib/site.ts';
import { gsap, useGSAP, useReducedMotion } from '../lib/motion.ts';
import { ButtonLink } from '../components/ui.tsx';

const TRACK = ['Order received', 'Confirmed', 'Work in progress', 'Quality check', 'Out for delivery'];

function TrackDemo() {
  const root = useRef<HTMLDivElement>(null), reduce = useReducedMotion();
  useGSAP(() => {
    if (reduce) return;
    gsap.timeline({ scrollTrigger: { trigger: root.current, start: 'top 80%', once: true } })
      .from('[data-line]', { scaleY: 0, transformOrigin: 'top', duration: 2, ease: 'none' })
      .from('[data-tick]', { scale: 0, duration: 0.5, stagger: 0.46, ease: 'back.out(3)' }, 0.05);
  }, { scope: root, dependencies: [reduce] });
  return (
    <div ref={root} aria-hidden className="relative rounded-2xl bg-white p-6 text-ink">
      <div className="absolute bottom-10 left-[2.3rem] top-9 w-1 rounded bg-line"><div data-line className="h-[78%] w-full rounded bg-blue" /></div>
      <ul className="grid gap-4">{TRACK.map((t, i) => <li key={t} className="relative flex items-center gap-3.5 font-semibold"><span className="grid size-7 place-items-center rounded-full bg-white">{i < 4 ? <CheckCircle data-tick size={30} weight="fill" className="text-blue" /> : <span className="size-3.5 rounded-full bg-line" />}</span>{t}</li>)}</ul>
    </div>
  );
}
const Tile = ({ className, children }: { className: string; children: ReactNode }) => <li className={`flex flex-col justify-between gap-6 rounded-[1.8rem] p-6 sm:p-8 ${className}`}>{children}</li>;

export default function Features() {
  const { data: site } = useSite();
  return (
    <ul className="grid gap-4 lg:grid-cols-3 lg:grid-rows-2">
      <Tile className="bg-sky lg:col-span-1 lg:row-span-2">
        <div><h3 className="text-3xl">Know where your file is</h3><p className="mt-2">Every change in status shows up with its date and time.</p></div>
        <TrackDemo />
        <ButtonLink to="/track" tone="ink" small className="self-start">Track an order</ButtonLink>
      </Tile>
      <Tile className="bg-marigold">
        <div aria-hidden className="flex gap-1">{[FilePdf, FileJpg, FileDoc].map((I, i) => <I key={i} size={62} weight="fill" style={{ rotate: `${(i - 1) * 9}deg` }} />)}</div>
        <div><h3 className="text-2xl">Snap it, scan it, send it</h3><p className="mt-1.5">Upload photos, PDFs or Word files. Up to 10 files, 15 MB each.</p></div>
      </Tile>
      <Tile className="bg-green">
        <MapPin aria-hidden size={62} weight="fill" className="text-ink" />
        <div><h3 className="text-2xl">Moved? Change the address</h3><p className="mt-1.5">Send a new one any time before your order is out for delivery.</p></div>
      </Tile>
      <Tile className="bg-ink text-white">
        <LockKey aria-hidden size={62} weight="fill" className="text-marigold" />
        <div><h3 className="text-2xl">Your files stay private</h3><p className="mt-1.5 text-pale">Only the signed-in AssignArt team can open what you upload.</p></div>
      </Tile>
      <Tile className="bg-pink">
        <WhatsappLogo aria-hidden size={62} weight="fill" />
        <div><h3 className="text-2xl">A person on WhatsApp</h3><p className="mb-4 mt-1.5">Ask before you order, or after.</p><a href={chatLink(site)} target="_blank" rel="noreferrer" className="btn btn-ink btn-sm">Start a chat</a></div>
      </Tile>
    </ul>
  );
}
