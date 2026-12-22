import { useRef } from 'react';
import { gsap, useGSAP, useReducedMotion } from '../lib/motion.ts';

/** A paragraph that darkens word by word as it is read. */
export default function Words({ children }: { children: string }) {
  const ref = useRef<HTMLParagraphElement>(null), reduce = useReducedMotion();
  useGSAP(() => {
    if (reduce) return;
    gsap.fromTo('span', { opacity: 0.22 }, { opacity: 1, ease: 'none', duration: 0.4, stagger: 0.1, scrollTrigger: { trigger: ref.current, start: 'top 82%', end: 'bottom 48%', scrub: 0.3 } });
  }, { scope: ref, dependencies: [reduce] });
  return <p ref={ref} className="display max-w-[24ch] text-[clamp(2rem,4.6vw,4rem)] leading-[1.12]">{children.split(' ').map((w, i) => <span key={i}>{w} </span>)}</p>;
}
