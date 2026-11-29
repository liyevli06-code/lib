import { useEffect } from 'react';
import { Navbar } from './components/layout/Navbar';
import { Hero } from './components/sections/Hero';
import { Planner } from './components/sections/Planner';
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
      </main>
    </>
  );
}
