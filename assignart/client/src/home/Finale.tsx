import { useRef } from 'react';
import { ButtonLink, Title } from '../components/ui.tsx';
import { ScrollTrigger, useGSAP } from '../lib/motion.ts';
import { useScene } from '../scene/useScene.ts';

/** The page ends the way a good evening does: everything back in its place. The files line up as you scroll. */
export default function Finale() {
  const root = useRef<HTMLElement>(null), host = useRef<HTMLDivElement>(null), progress = useRef(0);
  const { live, scene } = useScene(host, async (el, hooks) => (await import('../scene/shelf.ts')).mountShelf(el, { progress, ...hooks }));
  useGSAP(() => { ScrollTrigger.create({ trigger: host.current, start: 'top 92%', end: 'bottom 98%', onUpdate: (s) => { progress.current = s.progress; scene.current?.wake(); }, onRefresh: (s) => { progress.current = s.progress; } }); }, { scope: root });
  return (
    <section ref={root} className="relative overflow-hidden bg-[linear-gradient(#fff,#bcd4ff)] text-center">
      <div className="wrap relative z-10 pt-10 sm:pt-16"><Title big>Get it off your desk.</Title><p className="lead mx-auto mt-5 max-w-[40ch] text-soft">Four short steps. Your answers stay put if you go back.</p><ButtonLink to="/order" className="mt-8">Place an order</ButtonLink></div>
      <div className="relative mx-auto -mt-10 h-[24rem] w-full max-w-[90rem] sm:-mt-24 sm:h-[34rem]">
        <img src="/img/files.webp" alt="Five finished student files in yellow, blue, maroon, green and black covers" loading="lazy" width={1800} height={680} className={`absolute bottom-0 left-1/2 w-full max-w-5xl -translate-x-1/2 transition-opacity duration-300 max-sm:w-[190%] max-sm:max-w-none ${live ? 'opacity-0' : ''}`} />
        <div ref={host} aria-hidden className={`absolute inset-0 transition-opacity duration-300 ${live ? '' : 'opacity-0'}`} />
      </div>
    </section>
  );
}
