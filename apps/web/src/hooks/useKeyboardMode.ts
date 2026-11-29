import { useEffect, useState } from 'react';

const isTextField = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') && (t as HTMLInputElement).type !== 'checkbox';

/**
 * Telefonda yazı sahəsinə toxunanda ekran klaviaturası açılır və aşağıdakı paneli örtür.
 * Bu hook "yazı rejimi"ni açır və görünən sahənin real ölçüsünü (visualViewport) CSS dəyişənlərinə yazır:
 * panel tam görünən sahəni tutur, yazı sahəsi klaviaturadan yuxarıda qalır.
 */
export function useKeyboardMode(): boolean {
  const [on, setOn] = useState(false);

  useEffect(() => {
    const mobile = () => window.matchMedia('(max-width: 899px)').matches;
    let off: number | undefined;
    const root = document.documentElement;

    const sync = () => {
      const vv = window.visualViewport;
      root.style.setProperty('--vvh', `${Math.round(vv?.height ?? window.innerHeight)}px`);
      root.style.setProperty('--vvt', `${Math.round(vv?.offsetTop ?? 0)}px`);
    };
    const onIn = (e: FocusEvent) => {
      if (!mobile() || !isTextField(e.target)) return;
      window.clearTimeout(off);
      sync();
      setOn(true);
    };
    const onOut = () => {
      window.clearTimeout(off);
      // öneri sətrinə toxunuş bitsin deyə qısa gecikmə
      off = window.setTimeout(() => {
        if (!isTextField(document.activeElement)) setOn(false);
      }, 350);
    };

    document.addEventListener('focusin', onIn);
    document.addEventListener('focusout', onOut);
    window.visualViewport?.addEventListener('resize', sync);
    window.visualViewport?.addEventListener('scroll', sync);
    return () => {
      document.removeEventListener('focusin', onIn);
      document.removeEventListener('focusout', onOut);
      window.visualViewport?.removeEventListener('resize', sync);
      window.visualViewport?.removeEventListener('scroll', sync);
      window.clearTimeout(off);
    };
  }, []);

  return on;
}
