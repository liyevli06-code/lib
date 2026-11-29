import type { Stop } from '@smartroute/core/types';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, type LiteStop, type NearbyStop, type RouteWithStops } from '../../lib/api';
import { isFav, loadFavs, toggleFav, type FavStop } from '../../lib/favorites';
import { clearFocus, focusItinerary, focusLeg, focusPoint, focusStop, type MapFocus } from '../../lib/focus';
import { rideLegs } from '../../lib/geojson';
import { isSaved, loadSaved, removeSaved, toggleSaved, type SavedRoute } from '../../lib/saved-routes';
import { useGeolocation } from '../../hooks/useGeolocation';
import { useKeyboardMode } from '../../hooks/useKeyboardMode';
import { useLiveNavigation } from '../../hooks/useLiveNavigation';
import { usePlanner, type Place } from '../../hooks/usePlanner';
import type { MetaState } from '../../hooks/useMeta';
import { Sheet, type Snap } from '../layout/Sheet';
import { MapView } from '../map/MapView';
import { NavOverlay } from '../nav/NavOverlay';
import { NearbyStops } from '../nearby/NearbyStops';
import { RoutePanel } from '../panels/RoutePanel';
import { StopPanel } from '../panels/StopPanel';
import { StopsTab } from '../panels/StopsTab';
import { ResultsPanel } from '../results/ResultsPanel';
import { SavedRoutes } from '../results/SavedRoutes';
import { SearchPanel, type PickMode } from '../search/SearchPanel';
import { Icon, type IconName } from '../ui/Icon';
import { Notice } from '../ui/Notice';

type Tab = 'route' | 'stops' | 'saved';
type Panel = { kind: 'stop'; id: string; backRoute?: string } | { kind: 'route'; id: string } | null;

const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'route', label: 'Marşrut', icon: 'bus' },
  { id: 'stops', label: 'Dayanacaqlar', icon: 'pin' },
  { id: 'saved', label: 'Saxlanılanlar', icon: 'star' },
];

interface Props {
  meta: MetaState;
}

export function Planner({ meta }: Props) {
  const { state, dispatch, search } = usePlanner();
  const geo = useGeolocation();
  const typing = useKeyboardMode();

  const [tab, setTab] = useState<Tab>('route');
  const [snap, setSnap] = useState<Snap>('half');
  const [panel, setPanel] = useState<Panel>(null);
  const [pickMode, setPickMode] = useState<PickMode>(null);
  const [saved, setSaved] = useState<SavedRoute[]>(() => loadSaved());
  const [favs, setFavs] = useState<FavStop[]>(() => loadFavs());
  const [nearby, setNearby] = useState<NearbyStop[] | null>(null);
  const [allStops, setAllStops] = useState<LiteStop[] | null>(null);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [shapes, setShapes] = useState<RouteWithStops[]>([]);
  const [panelRoute, setPanelRoute] = useState<RouteWithStops | null>(null);
  const [rerouting, setRerouting] = useState(false);
  const routeCache = useRef(new Map<string, RouteWithStops>());

  const selected = useMemo(
    () => state.result?.itineraries.find((i) => i.id === state.selectedId) ?? null,
    [state.result, state.selectedId],
  );
  const nav = useLiveNavigation(selected);

  const datasetReady = meta.status === 'ready';
  useEffect(() => {
    if (!datasetReady) return;
    api.stops().then(setAllStops).catch(() => setAllStops(null));
  }, [datasetReady]);

  // seçilmiş marşrutdakı avtobusların real yol xətləri (varsa)
  useEffect(() => {
    if (!selected) return setShapes([]);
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

  const placeFromCoords = useCallback(async (lat: number, lon: number, fallback: string, set: (p: Place) => void) => {
    set({ lat, lon, name: fallback });
    try {
      const name = await api.reverse(lat, lon);
      if (name) set({ lat, lon, name });
    } catch {
      /* ad tapılmasa, ehtiyat ad qalır */
    }
  }, []);

  const setFrom = useCallback((place: Place | null) => dispatch({ type: 'setFrom', place }), [dispatch]);
  const setTo = useCallback((place: Place | null) => dispatch({ type: 'setTo', place }), [dispatch]);

  const onPick = (lat: number, lon: number) => {
    if (pickMode === 'from') void placeFromCoords(lat, lon, 'Xəritədə seçilmiş nöqtə', setFrom);
    if (pickMode === 'to') void placeFromCoords(lat, lon, 'Xəritədə seçilmiş nöqtə', setTo);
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

  const submit = () => {
    setPanel(null);
    setSnap('half');
    void search();
  };

  const openStop = useCallback((id: string, backRoute?: string) => {
    setPanel({ kind: 'stop', id, backRoute });
    setSnap('half');
    const s = allStops?.find((x) => x.id === id);
    if (s) setFocus(focusPoint(s));
  }, [allStops]);

  const closePanel = () => {
    const back = panel?.kind === 'stop' ? panel.backRoute : undefined;
    setFocus(clearFocus());
    setPanel(back ? { kind: 'route', id: back } : null);
  };

  const onRouteLoaded = useCallback((r: RouteWithStops | null) => setPanelRoute(r), []);

  const toggleFavorite = (s: Stop) => setFavs((l) => toggleFav(l, s));

  const routeFromStop = (s: Stop) => {
    setFrom({ lat: s.lat, lon: s.lon, name: s.name ?? 'Dayanacaq' });
    setPanel(null);
    setFocus(clearFocus());
    setTab('route');
    setSnap('half');
  };

  const startNav = () => {
    nav.start();
    setSnap('peek');
  };

  const reroute = async () => {
    if (!nav.fix || !state.to) return;
    setRerouting(true);
    const here: Place = { lat: nav.fix.lat, lon: nav.fix.lon, name: 'Hazırkı yerim' };
    nav.stop();
    dispatch({ type: 'setFrom', place: here });
    await search({ from: here, to: state.to });
    setRerouting(false);
    setSnap('half');
  };

  const openSaved = (s: SavedRoute) => {
    dispatch({ type: 'setFrom', place: s.from });
    dispatch({ type: 'setTo', place: s.to });
    setTab('route');
    setPanel(null);
    setSnap('half');
    void search({ from: s.from, to: s.to });
  };

  const currentSaved = state.from && state.to ? isSaved(saved, state.from, state.to) : false;
  const datasetMissing = meta.status === 'unavailable' && meta.code === 'dataset_missing';
  const mapShapes = panel?.kind === 'route' && panelRoute ? [panelRoute] : shapes;
  const selectTab = (t: Tab) => {
    setTab(t);
    setPanel(null);
    setFocus(clearFocus());
    if (snap === 'peek') setSnap('half');
  };

  return (
    <section id="planner" className={`app ${typing ? 'app--typing' : ''}`}>
      <div className="app__map">
        {pickMode && (
          <div className="map-hint" role="status">
            Xəritədə <b>{pickMode === 'from' ? 'başlanğıc' : 'təyinat'}</b> nöqtəsinə toxunun
          </div>
        )}
        <MapView
          from={state.from}
          to={state.to}
          itinerary={tab === 'route' && !panel ? selected : null}
          routeShapes={mapShapes}
          stops={allStops ?? []}
          focus={focus}
          pickMode={pickMode}
          onPick={onPick}
          onStopClick={(id) => openStop(id, panel?.kind === 'route' ? panel.id : undefined)}
          user={nav.fix}
          navSplit={nav.split}
          follow={nav.active && nav.follow}
          onUserMoved={() => nav.setFollow(false)}
        />
      </div>

      {nav.active && (
        <NavOverlay
          guidance={nav.guidance}
          fix={nav.fix}
          waiting={nav.waiting}
          error={nav.error}
          lowAccuracy={nav.lowAccuracy}
          offRoute={nav.offRoute}
          saver={nav.saver}
          follow={nav.follow}
          onFollow={nav.setFollow}
          onStop={nav.stop}
          onReroute={() => void reroute()}
          onDismissOffRoute={nav.dismissOffRoute}
          rerouting={rerouting}
        />
      )}

      <Sheet snap={snap} onSnap={setSnap} hidden={nav.active}>
        <div className="panel__tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              className={`panel__tab ${tab === t.id ? 'panel__tab--on' : ''}`}
              onClick={() => selectTab(t.id)}
            >
              {t.label}
              {t.id === 'saved' && saved.length > 0 && <span className="count">{saved.length}</span>}
            </button>
          ))}
        </div>

        {datasetMissing && (
          <Notice tone="warn" title="Məlumat bazası hələ yüklənməyib">
            Real Bakı nəqliyyat datası çəkilməyib. Sistem demo/uydurma marşrut göstərmir.
          </Notice>
        )}
        {meta.status === 'ready' && meta.meta.ageDays > 30 && (
          <Notice tone="warn">Məlumat {meta.meta.ageDays} gün əvvəl yenilənib — marşrutlar dəyişmiş ola bilər.</Notice>
        )}
        {geo.error && <Notice tone="error">{geo.error}</Notice>}
        {nav.error && !nav.active && <Notice tone="error">{nav.error === 'insecure' ? 'Canlı naviqasiya yalnız HTTPS bağlantıda işləyir.' : 'Naviqasiya başlamadı. GPS icazəsini yoxlayın.'}</Notice>}

        {panel?.kind === 'stop' && (
          <StopPanel
            stopId={panel.id}
            favorite={isFav(favs, panel.id)}
            onToggleFav={toggleFavorite}
            onClose={closePanel}
            onRouteFrom={routeFromStop}
            onOpenRoute={(id) => {
              setFocus(clearFocus());
              setPanel({ kind: 'route', id });
            }}
          />
        )}
        {panel?.kind === 'route' && (
          <RoutePanel
            routeId={panel.id}
            onLoaded={onRouteLoaded}
            onClose={closePanel}
            onStop={(s) => openStop(s.id, panel.id)}
          />
        )}

        {!panel && tab === 'route' && (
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
              onSubmit={submit}
            />
            <ResultsPanel
              state={state}
              saved={currentSaved}
              onSort={(sort) => dispatch({ type: 'sort', sort })}
              onSelect={(id) => {
                dispatch({ type: 'select', id });
                const it = state.result?.itineraries.find((i) => i.id === id);
                if (it) setFocus(focusItinerary(it));
              }}
              onToggleSave={() => {
                if (state.from && state.to) setSaved((l) => toggleSaved(l, state.from!, state.to!));
              }}
              onLeg={(i) => selected && setFocus(focusLeg(selected.legs[i]))}
              onStop={(s) => setFocus(focusStop(s))}
              onNavigate={startNav}
            />
          </>
        )}

        {!panel && tab === 'stops' && (
          <>
            <StopsTab stops={allStops} favs={favs} onOpen={(id) => openStop(id)} />
            <h3 className="spanel__h">Yaxınlıqdakı dayanacaqlar</h3>
            <NearbyStops
              center={state.from}
              items={nearby}
              onLoaded={(items, c) => {
                setNearby(items);
                setFocus(focusPoint(c, 15.5));
              }}
              onFocusStop={(n) => openStop(n.stop.id)}
            />
          </>
        )}

        {!panel && tab === 'saved' && (
          <SavedRoutes items={saved} onOpen={openSaved} onRemove={(id) => setSaved((l) => removeSaved(l, id))} />
        )}
      </Sheet>

      <nav className="bnav" aria-label="Əsas bölmələr" hidden={nav.active || typing}>
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'bnav__on' : ''} onClick={() => selectTab(t.id)} aria-current={tab === t.id}>
            <Icon name={t.icon} size={20} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
    </section>
  );
}
