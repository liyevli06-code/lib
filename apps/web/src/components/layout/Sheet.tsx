import { useRef, useState, type ReactNode } from 'react';

export type Snap = 'peek' | 'half' | 'full';

interface Props {
  snap: Snap;
  onSnap: (s: Snap) => void;
  hidden?: boolean;
  children: ReactNode;
}

const FRAC: Record<Snap, number> = { peek: 0, half: 0.45, full: 0.92 };
const PEEK_PX = 88;

/**
 * Mobil aşağı panel (üç mövqe: 88px / 45vh / 92vh, sürüşdürülə bilər).
 * Geniş ekranda CSS onu sol üzən panelə çevirir və bu hündürlük dəyərləri istifadə olunmur.
 */
export function Sheet({ snap, onSnap, hidden, children }: Props) {
  const [drag, setDrag] = useState<number | null>(null);
  const start = useRef<{ y: number; h: number } | null>(null);
  const heightFor = (s: Snap) => (s === 'peek' ? PEEK_PX : window.innerHeight * FRAC[s]);

  const down = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    start.current = { y: e.clientY, h: heightFor(snap) };
    setDrag(start.current.h);
  };
  const move = (e: React.PointerEvent) => {
    if (!start.current) return;
    const h = start.current.h + (start.current.y - e.clientY);
    setDrag(Math.max(PEEK_PX, Math.min(window.innerHeight * FRAC.full, h)));
  };
  const up = () => {
    if (!start.current || drag === null) return;
    const moved = Math.abs(drag - start.current.h);
    if (moved < 6) {
      onSnap(snap === 'peek' ? 'half' : snap === 'half' ? 'full' : 'half');
    } else {
      const order: Snap[] = ['peek', 'half', 'full'];
      onSnap(order.reduce((best, s) => (Math.abs(heightFor(s) - drag) < Math.abs(heightFor(best) - drag) ? s : best)));
    }
    start.current = null;
    setDrag(null);
  };

  return (
    <aside
      className={`sheet sheet--${snap} ${drag !== null ? 'sheet--drag' : ''}`}
      style={drag !== null ? ({ '--sheet-h': `${drag}px` } as React.CSSProperties) : undefined}
      hidden={hidden}
    >
      <button
        type="button"
        className="sheet__handle"
        aria-label="Paneli sürüşdür və ya genişləndir"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <span />
      </button>
      <div className="sheet__body" data-lenis-prevent>
        {children}
      </div>
    </aside>
  );
}
