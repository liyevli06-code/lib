import { useEffect } from 'react';
import { Footer } from './components/layout/Footer';
import { Navbar } from './components/layout/Navbar';
import { Hero } from './components/sections/Hero';
import { HowItWorks } from './components/sections/HowItWorks';
import { Planner } from './components/sections/Planner';
import { Transparency } from './components/sections/Transparency';
import { useMeta } from './hooks/useMeta';
import { createSmoothScroll } from './lib/smooth-scroll';

export default function App() {
  // Lenis App səviyyəsində bir dəfə qurulur və gsap.ticker ilə sinxronlaşır.
  useEffect(() => createSmoothScroll(), []);

  const meta = useMeta();

  return (
    <>
      <Navbar />
      <main>
        <Hero meta={meta} />
        <Planner meta={meta} />
        <HowItWorks />
        <Transparency meta={meta} />
      </main>
      <Footer />
    </>
  );
}
