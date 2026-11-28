import Lenis from 'lenis';
import { gsap, prefersReducedMotion, ScrollTrigger } from './gsap';

let instance: Lenis | null = null;

/**
 * Lenis App səviyyəsində yalnız BİR dəfə qurulur (App.tsx) və GSAP ticker ilə sinxronlaşdırılır:
 * Lenis-in öz RAF dövrü söndürülür, kadrı gsap.ticker idarə edir, ScrollTrigger isə
 * hər scroll hadisəsində yenilənir.
 */
export function createSmoothScroll(): () => void {
  if (instance || prefersReducedMotion()) return () => {};

  const lenis = new Lenis({ autoRaf: false, lerp: 0.1 });
  instance = lenis;

  lenis.on('scroll', ScrollTrigger.update);
  const tick = (time: number) => lenis.raf(time * 1000);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);

  return () => {
    gsap.ticker.remove(tick);
    lenis.destroy();
    instance = null;
  };
}

/** Səhifədəki elementə hamar keçid (Lenis yoxdursa adi scroll). */
export function scrollToTarget(target: string | HTMLElement): void {
  if (instance) {
    instance.scrollTo(target, { offset: -72 });
    return;
  }
  const el = typeof target === 'string' ? document.querySelector(target) : target;
  el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
