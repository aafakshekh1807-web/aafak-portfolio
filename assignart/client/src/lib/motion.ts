import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { useEffect, useSyncExternalStore } from 'react';

gsap.registerPlugin(useGSAP, ScrollTrigger);
export { gsap, ScrollTrigger, useGSAP };

const query = typeof matchMedia === 'undefined' ? null : matchMedia('(prefers-reduced-motion: reduce)'); // null while the server draws the page
export const reducedMotion = () => query?.matches ?? false;
export const useReducedMotion = () => useSyncExternalStore((cb) => { query?.addEventListener('change', cb); return () => query?.removeEventListener('change', cb); }, reducedMotion, () => false);

let lenis: Lenis | null = null;
/** Smooth wheel scrolling for mouse and trackpad. Touch keeps the phone's own scrolling. */
export function useSmoothScroll(enabled: boolean) {
  const reduce = useReducedMotion();
  useEffect(() => {
    if (!enabled || reduce) return;
    const l = new Lenis({ lerp: 0.12, anchors: { offset: -96 } });
    lenis = l;
    l.on('scroll', ScrollTrigger.update);
    const tick = (t: number) => l.raf(t * 1000);
    gsap.ticker.add(tick); gsap.ticker.lagSmoothing(0);
    return () => { gsap.ticker.remove(tick); l.destroy(); lenis = null; };
  }, [enabled, reduce]);
}
export function scrollToTop(smooth = false) {
  if (lenis) lenis.scrollTo(0, { immediate: !smooth, force: true }); else scrollTo({ top: 0, behavior: smooth && !reducedMotion() ? 'smooth' : 'instant' });
}
export const pauseScroll = (paused: boolean) => { if (paused) lenis?.stop(); else lenis?.start(); document.documentElement.style.overflow = paused ? 'hidden' : ''; };
