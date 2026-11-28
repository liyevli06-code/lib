import { useLayoutEffect, type RefObject } from 'react';
import { gsap, prefersReducedMotion } from '../lib/gsap';

/**
 * GSAP ScrollTrigger ilə: konteyner görünəndə `selector`-a uyğun uşaqlar ardıcıl yuxarı süzülərək çıxır.
 */
export function useReveal(ref: RefObject<HTMLElement | null>, selector = '[data-reveal]') {
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      const items = gsap.utils.toArray<HTMLElement>(selector, root);
      if (items.length === 0) return;
      gsap.from(items, {
        y: 36,
        autoAlpha: 0,
        duration: 0.8,
        ease: 'power3.out',
        stagger: 0.09,
        scrollTrigger: { trigger: root, start: 'top 82%', once: true },
      });
    }, root);
    return () => ctx.revert();
  }, [ref, selector]);
}
