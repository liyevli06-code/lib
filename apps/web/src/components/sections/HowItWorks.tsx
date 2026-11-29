import { useRef } from 'react';
import { useReveal } from '../../hooks/useReveal';
import SpotlightCard from '../reactbits/SpotlightCard';
import { Icon, type IconName } from '../ui/Icon';

const ITEMS: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'search',
    title: 'Ağıllı axtarış',
    text: 'Haradan və haraya yazın, GPS ilə cari yerinizi seçin və ya xəritədə nöqtə göstərin.',
  },
  {
    icon: 'bus',
    title: 'Dörd variant',
    text: 'Ən sürətli, ən az piyada, ən az dəyişmə və ən rahat marşrutlar yan-yana müqayisə olunur.',
  },
  {
    icon: 'pin',
    title: 'Xəritədə izləyin',
    text: 'Dayanacaqlar, avtobus xətti, dəyişmə nöqtələri və piyada hissələri xəritədə göstərilir.',
  },
  {
    icon: 'info',
    title: 'Dürüst məlumat',
    text: 'Bilinməyən dəyər “məlumat yoxdur”, hesablanan dəyər “təxmini” kimi işarələnir.',
  },
];

export function HowItWorks() {
  const root = useRef<HTMLElement>(null);
  useReveal(root);
  return (
    <section id="how" className="section" ref={root}>
      <div className="container">
        <p className="eyebrow" data-reveal>
          Necə işləyir
        </p>
        <h2 className="h2" data-reveal>
          Sadə görünür, çünki mürəkkəbliyi arxada həll edirik.
        </h2>
        <div className="grid4">
          {ITEMS.map((it) => (
            <div key={it.title} data-reveal>
              <SpotlightCard theme="light" spotlightColor="#3b82f6" className="feature">
                <span className="feature__icon">
                  <Icon name={it.icon} size={22} />
                </span>
                <h3 className="feature__title">{it.title}</h3>
                <p className="feature__text">{it.text}</p>
              </SpotlightCard>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
