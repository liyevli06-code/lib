import { useEffect, useState } from 'react';
import { ScrollTrigger } from '../../lib/gsap';
import { InstallButton } from './InstallButton';
import { scrollToTarget } from '../../lib/smooth-scroll';

const LINKS = [
  { href: '#planner', label: 'Marşrut' },
  { href: '#how', label: 'Necə işləyir' },
  { href: '#data', label: 'Məlumat mənbələri' },
];

export function Navbar() {
  const [solid, setSolid] = useState(false);

  useEffect(() => {
    const st = ScrollTrigger.create({
      start: 40,
      end: 'max',
      onUpdate: (self) => setSolid(self.scroll() > 40),
    });
    return () => st.kill();
  }, []);

  return (
    <header className={`theme-navy nav ${solid ? 'nav--solid' : ''}`}>
      <div className="container nav__inner">
        <a
          className="brand"
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            scrollToTarget('#top');
          }}
        >
          <span className="brand__mark" aria-hidden="true" />
          SmartRoute
        </a>
        <nav className="nav__links" aria-label="Əsas naviqasiya">
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              onClick={(e) => {
                e.preventDefault();
                scrollToTarget(l.href);
              }}
            >
              {l.label}
            </a>
          ))}
        </nav>
        <InstallButton />
      </div>
    </header>
  );
}
