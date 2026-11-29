import { useRef } from 'react';
import { fmtDate } from '../../lib/format';
import { useReveal } from '../../hooks/useReveal';
import type { MetaState } from '../../hooks/useMeta';
import SpotlightCard from '../reactbits/SpotlightCard';
import { DataFlag } from '../ui/DataFlag';
import { Notice } from '../ui/Notice';

interface Props {
  meta: MetaState;
}

function Row({ label, value, total }: { label: string; value: number; total: number }) {
  return (
    <li className="cov">
      <span>{label}</span>
      <span>
        {value === 0 ? <DataFlag kind="missing" /> : `${value} / ${total}`}
      </span>
    </li>
  );
}

export function Transparency({ meta }: Props) {
  const root = useRef<HTMLElement>(null);
  useReveal(root);
  const m = meta.status === 'ready' ? meta.meta : null;

  return (
    <section id="data" className="section" ref={root}>
      <div className="container">
        <p className="eyebrow" data-reveal>
          Məlumat mənbələri və şəffaflıq
        </p>
        <h2 className="h2" data-reveal>
          Nəyi bildiyimizi də, bilmədiyimizi də açıq deyirik.
        </h2>

        <div className="grid3">
          <div data-reveal>
            <SpotlightCard theme="light" spotlightColor="#3b82f6" className="tcard">
              <h3 className="feature__title">Mənbələr</h3>
              {m ? (
                <ul className="plain-list">
                  {m.sources.map((s) => (
                    <li key={s.name}>
                      <a href={s.url} target="_blank" rel="noreferrer">
                        {s.name}
                      </a>{' '}
                      <span className="muted">· {s.license}</span>
                    </li>
                  ))}
                  <li className="muted">Son yenilənmə: {fmtDate(m.generatedAt)}</li>
                </ul>
              ) : (
                <p className="muted">Məlumat bazası yüklənməyib — mənbə siyahısı yoxdur.</p>
              )}
            </SpotlightCard>
          </div>

          <div data-reveal>
            <SpotlightCard theme="light" spotlightColor="#3b82f6" className="tcard">
              <h3 className="feature__title">Məlumat əhatəsi</h3>
              {m ? (
                <ul className="plain-list">
                  <Row label="Haqqı təsdiqlənmiş marşrut" value={m.coverage.routesWithFare} total={m.counts.routes} />
                  <Row label="Cədvəl/interval məlum marşrut" value={m.coverage.routesWithSchedule} total={m.counts.routes} />
                  <Row label="Real yol xətti olan marşrut" value={m.coverage.routesWithShape} total={m.counts.routes} />
                  <Row label="Əlçatanlıq məlum dayanacaq" value={m.coverage.stopsWithWheelchair} total={m.counts.stops} />
                </ul>
              ) : (
                <p className="muted">Real data yüklənəndən sonra burada göstəriləcək.</p>
              )}
            </SpotlightCard>
          </div>

          <div data-reveal>
            <SpotlightCard theme="light" spotlightColor="#3b82f6" className="tcard">
              <h3 className="feature__title">Hələlik olmayanlar</h3>
              <ul className="plain-list">
                <li>
                  Real vaxtda avtobus izləmə —{' '}
                  {m && !m.realtime.available ? <DataFlag kind="missing">mənbə qoşulmayıb</DataFlag> : 'mənbə yoxdur'}
                </li>
                <li>Rəsmi hərəkət cədvəli — açıq mənbə tapılmayıb, vaxtlar təxminidir</li>
                <li>Gediş haqqı — yalnız mənbəsi göstərilən dəyərlər, qalanı “məlumat yoxdur”</li>
              </ul>
            </SpotlightCard>
          </div>
        </div>

        {m?.changes && (
          <div className="changes" data-reveal>
            <Notice
              tone={m.changes.added.length + m.changes.removed.length + m.changes.changed.length > 0 ? 'warn' : 'info'}
              title="Son yeniləmədə marşrut dəyişiklikləri"
            >
              {m.changes.previousGeneratedAt
                ? `Əlavə olunan: ${m.changes.added.length}, silinən: ${m.changes.removed.length}, dəyişən: ${m.changes.changed.length}.`
                : 'Bu, ilk məlumat yükləməsidir — müqayisə üçün əvvəlki versiya yoxdur.'}
              {m.changes.changed.length > 0 && (
                <>
                  {' '}
                  Dəyişən marşrutlar: {m.changes.changed.slice(0, 12).map((c) => c.ref).join(', ')}
                  {m.changes.changed.length > 12 ? '…' : ''}
                </>
              )}
            </Notice>
          </div>
        )}
      </div>
    </section>
  );
}
