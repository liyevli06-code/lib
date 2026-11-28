import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Route } from '@smartroute/core/types';
import { api, type NearbyStop } from '../../lib/api';
import { rideLegs } from '../../lib/geojson';
import { isSaved, loadSaved, removeSaved, toggleSaved, type SavedRoute } from '../../lib/saved-routes';
import { useGeolocation } from '../../hooks/useGeolocation';
import { usePlanner, type Place } from '../../hooks/usePlanner';
import { useReveal } from '../../hooks/useReveal';
import type { MetaState } from '../../hooks/useMeta';
import { MapView } from '../map/MapView';
import { NearbyStops } from '../nearby/NearbyStops';
import { ResultsPanel } from '../results/ResultsPanel';
import { SavedRoutes } from '../results/SavedRoutes';
import { SearchPanel, type PickMode } from '../search/SearchPanel';
import { Notice } from '../ui/Notice';

type Tab = 'route' | 'nearby' | 'saved';

const TABS: { id: Tab; label: string }[] = [
  { id: 'route', label: 'Marşrut' },
  { id: 'nearby', label: 'Yaxınlıq' },
  { id: 'saved', label: 'Saxlanılanlar' },
];

interface Props {
  meta: MetaState;
}

export function Planner({ meta }: Props) {
  const { state, dispatch, search } = usePlanner();
  const geo = useGeolocation();
  const head = useRef<HTMLDivElement>(null);
  useReveal(head);

  const [tab, setTab] = useState<Tab>('route');
  const [pickMode, setPickMode] = useState<PickMode>(null);
  const [saved, setSaved] = useState<SavedRoute[]>(() => loadSaved());
  const [nearby, setNearby] = useState<NearbyStop[] | null>(null);
  const [focus, setFocus] = useState<{ lat: number; lon: number } | null>(null);
  const [shapes, setShapes] = useState<Route[]>([]);
  const routeCache = useRef(new Map<string, Route>());

  const selected = useMemo(
    () => state.result?.itineraries.find((i) => i.id === state.selectedId) ?? null,
    [state.result, state.selectedId],
  );

  // Seçilmiş marşrutdakı avtobusların real yol xətlərini yüklə (varsa)
  useEffect(() => {
    if (!selected) {
      setShapes([]);
      return;
    }
    let alive = true;
    const ids = [...new Set(rideLegs(selected).map((l) => l.routeId))];
    Promise.all(
      ids.map(async (id) => {
        const hit = routeCache.current.get(id);
        if (hit) return hit;
        const r = await api.routeDetail(id);
        routeCache.current.set(id, r);
        return r;
      }),
    )
      .then((rs) => alive && setShapes(rs))
      .catch(() => alive && setShapes([]));
    return () => {
      alive = false;
    };
  }, [selected]);

  const placeFromCoords = useCallback(
    async (lat: number, lon: number, fallback: string, set: (p: Place) => void) => {
      set({ lat, lon, name: fallback });
      try {
        const name = await api.reverse(lat, lon);
        if (name) set({ lat, lon, name });
      } catch {
        /* ad tapılmasa, ehtiyat ad qalır */
      }
    },
    [],
  );

  const setFrom = useCallback((place: Place | null) => dispatch({ type: 'setFrom', place }), [dispatch]);
  const setTo = useCallback((place: Place | null) => dispatch({ type: 'setTo', place }), [dispatch]);

  const onPick = (lat: number, lon: number) => {
    if (pickMode === 'from') placeFromCoords(lat, lon, 'Xəritədə seçilmiş nöqtə', setFrom);
    if (pickMode === 'to') placeFromCoords(lat, lon, 'Xəritədə seçilmiş nöqtə', setTo);
    setPickMode(null);
  };

  const onLocate = async () => {
    try {
      const p = await geo.locate();
      await placeFromCoords(p.lat, p.lon, 'Hazırkı yerim', setFrom);
    } catch {
      /* mesaj geo.error-dadır */
    }
  };

  const currentSaved =
    state.from && state.to ? isSaved(saved, state.from, state.to) : false;

  const openSaved = (s: SavedRoute) => {
    dispatch({ type: 'setFrom', place: s.from });
    dispatch({ type: 'setTo', place: s.to });
    setTab('route');
    void search({ from: s.from, to: s.to });
  };

  const datasetMissing = meta.status === 'unavailable' && meta.code === 'dataset_missing';

  return (
    <section id="planner" className="planner">
      <div className="container planner__head" ref={head}>
        <p className="eyebrow" data-reveal>
          Marşrut planlaşdırıcı
        </p>
        <h2 className="h2" data-reveal>
          Haradan hara? Qalanını biz göstərək.
        </h2>
      </div>

      <div className="planner__shell">
        <aside className="panel">
          <div className="panel__tabs" role="tablist">
            {TABS.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                className={`panel__tab ${tab === t.id ? 'panel__tab--on' : ''}`}
                onClick={() => setTab(t.id)}
              >
                {t.label}
                {t.id === 'saved' && saved.length > 0 && <span className="count">{saved.length}</span>}
              </button>
            ))}
          </div>

          <div className="panel__body" data-lenis-prevent>
            {datasetMissing && (
              <Notice tone="warn" title="Məlumat bazası hələ yüklənməyib">
                Real Bakı nəqliyyat datası çəkilməyib. Sistem demo/uydurma marşrut göstərmir. Qurulum:{' '}
                <code>npm run data:build</code>
              </Notice>
            )}
            {meta.status === 'ready' && meta.meta.ageDays > 30 && (
              <Notice tone="warn">
                Məlumat {meta.meta.ageDays} gün əvvəl yenilənib — marşrutlar dəyişmiş ola bilər.
              </Notice>
            )}
            {geo.error && <Notice tone="error">{geo.error}</Notice>}

            {tab === 'route' && (
              <>
                <SearchPanel
                  state={state}
                  pickMode={pickMode}
                  locating={geo.status === 'loading'}
                  onFrom={setFrom}
                  onTo={setTo}
                  onSwap={() => dispatch({ type: 'swap' })}
                  onAccessible={(value) => dispatch({ type: 'setAccessible', value })}
                  onLocate={onLocate}
                  onPick={setPickMode}
                  onSubmit={() => void search()}
                />
                <ResultsPanel
                  state={state}
                  saved={currentSaved}
                  onVariant={(variant) => dispatch({ type: 'variant', variant })}
                  onSelect={(id) => dispatch({ type: 'select', id })}
                  onToggleSave={() => {
                    if (state.from && state.to) setSaved((l) => toggleSaved(l, state.from!, state.to!));
                  }}
                />
              </>
            )}

            {tab === 'nearby' && (
              <NearbyStops
                center={state.from}
                items={nearby}
                onLoaded={(items, c) => {
                  setNearby(items);
                  setFocus(c);
                }}
                onFocusStop={(n) => setFocus({ lat: n.stop.lat, lon: n.stop.lon })}
              />
            )}

            {tab === 'saved' && (
              <SavedRoutes items={saved} onOpen={openSaved} onRemove={(id) => setSaved((l) => removeSaved(l, id))} />
            )}
          </div>
        </aside>

        <div className="planner__map">
          {pickMode && (
            <div className="map-hint" role="status">
              Xəritədə <b>{pickMode === 'from' ? 'başlanğıc' : 'təyinat'}</b> nöqtəsinə toxunun
            </div>
          )}
          <MapView
            from={state.from}
            to={state.to}
            itinerary={tab === 'route' ? selected : null}
            routeShapes={tab === 'route' ? shapes : []}
            nearby={tab === 'nearby' ? nearby : null}
            focus={focus}
            pickMode={pickMode}
            onPick={onPick}
          />
        </div>
      </div>
    </section>
  );
}
