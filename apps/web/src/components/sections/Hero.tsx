import { useLayoutEffect, useRef } from 'react';
import { gsap, prefersReducedMotion } from '../../lib/gsap';
import { scrollToTarget } from '../../lib/smooth-scroll';
import type { MetaState } from '../../hooks/useMeta';
import Aurora from '../reactbits/Aurora';
import BlurText from '../reactbits/BlurText';
import CountUp from '../reactbits/CountUp';
import ShinyText from '../reactbits/ShinyText';

interface Props {
  meta: MetaState;
}

export function Hero({ meta }: Props) {
  const root = useRef<HTMLElement>(null);

  // Scroll zamanı məzmun yuxarı çəkilib solur, fon yavaş hərəkət edir (ScrollTrigger scrub)
  useLayoutEffect(() => {
    const node = root.current;
    if (!node || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      const trigger = { trigger: node, start: 'top top', end: 'bottom top', scrub: true };
      gsap.to('.hero__content', { yPercent: -14, autoAlpha: 0.1, ease: 'none', scrollTrigger: trigger });
      gsap.to('.hero__bg', { yPercent: 18, ease: 'none', scrollTrigger: trigger });
    }, node);
    return () => ctx.revert();
  }, []);

  return (
    <section id="top" className="hero theme-navy" ref={root}>
      <div className="hero__bg" aria-hidden="true">
        <Aurora colorStops={['#1d4ed8', '#60a5fa', '#0b1b4d']} amplitude={0.9} blend={0.6} speed={0.6} />
      </div>
      <div className="hero__fade" aria-hidden="true" />

      <div className="container hero__content">
        <ShinyText
          text="Açıq məlumata əsaslanır · heç nə uydurulmur"
          className="hero__badge"
          color="#9db7ff"
          shineColor="#ffffff"
          speed={3}
        />
        <h1 className="hero__title">
          <BlurText
            text="Bakıda hara getsən, hansı avtobusa minəcəyini bil."
            animateBy="words"
            direction="bottom"
            delay={90}
            trigger="load"
          />
        </h1>
        <p className="hero__lead">
          Ünvanı yaz və ya GPS-lə başla: hansı avtobusa, harada minib harada düşməli, harada dəyişməli, nə qədər
          piyada getməli olduğunu addım-addım və xəritədə göstəririk.
        </p>
        <div className="hero__cta">
          <button className="btn btn--primary btn--lg" onClick={() => scrollToTarget('#planner')}>
            Marşrutu tap
          </button>
          <button className="btn btn--ghost btn--lg" onClick={() => scrollToTarget('#data')}>
            Məlumat haradan gəlir?
          </button>
        </div>

        <dl className="hero__stats">
          {meta.status === 'ready' ? (
            <>
              <div>
                <dt>marşrut</dt>
                <dd>
                  <CountUp to={meta.meta.counts.routes} duration={1.6} separator=" " />
                </dd>
              </div>
              <div>
                <dt>dayanacaq</dt>
                <dd>
                  <CountUp to={meta.meta.counts.stops} duration={1.8} separator=" " />
                </dd>
              </div>
            </>
          ) : (
            <p className="hero__stats-note">
              {meta.status === 'loading'
                ? 'Məlumat bazası yoxlanılır…'
                : 'Məlumat bazası hələ yüklənməyib — real data olmadan rəqəm göstərilmir.'}
            </p>
          )}
        </dl>
      </div>
    </section>
  );
}
