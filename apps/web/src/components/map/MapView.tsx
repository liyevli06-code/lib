import { Map as MlMap, Marker, NavigationControl, setWorkerUrl, type GeoJSONSource } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef, useState } from 'react';
import type { Itinerary, LatLon, Route } from '@smartroute/core/types';
import type { LiteStop } from '../../lib/api';
import { BUS_COLORS, END_COLOR, START_COLOR, WALK_COLOR } from '../../lib/colors';
import type { MapFocus } from '../../lib/focus';
import { EMPTY_FC, itineraryToGeo, lineFC, ringPolygon, routeShapeCollection } from '../../lib/geojson';
import type { UserFix } from '../../hooks/useLiveNavigation';
import type { Place } from '../../hooks/usePlanner';
import type { PickMode } from '../search/SearchPanel';
import { BAKU_CENTER, mapStyle } from './map-style';

interface Props {
  from: Place | null;
  to: Place | null;
  itinerary: Itinerary | null;
  routeShapes: Route[];
  stops: LiteStop[];
  focus: MapFocus | null;
  pickMode: PickMode;
  onPick: (lat: number, lon: number) => void;
  onStopClick: (id: string) => void;
  user: UserFix | null;
  navSplit: { done: LatLon[]; rest: LatLon[] } | null;
  follow: boolean;
  onUserMoved: () => void;
}

setWorkerUrl(workerUrl);

const el = (cls: string, text?: string) => {
  const d = document.createElement('div');
  d.className = cls;
  if (text) d.textContent = text;
  return d;
};

const setData = (map: MlMap, id: string, data: GeoJSON.FeatureCollection) =>
  (map.getSource(id) as GeoJSONSource | undefined)?.setData(data);

/** Panelin xəritəni örtdüyü hissəni nəzərə alan boşluq (desktop: sol panel, mobil: aşağı paneli). */
function padding() {
  const wide = window.innerWidth >= 900;
  return wide
    ? { top: 90, bottom: 90, left: 520, right: 70 }
    : { top: 150, bottom: Math.round(window.innerHeight * 0.5), left: 30, right: 30 };
}

export function MapView(props: Props) {
  const { from, to, itinerary, routeShapes, stops, focus, pickMode, user, navSplit, follow } = props;
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const [ready, setReady] = useState(false);
  const endpointMarkers = useRef<Marker[]>([]);
  const legMarkers = useRef<Marker[]>([]);
  const userMarker = useRef<Marker | null>(null);
  const fitted = useRef<Itinerary | null>(null);
  const cb = useRef(props);
  cb.current = props;

  useEffect(() => {
    if (!box.current) return;
    const map = new MlMap({
      container: box.current,
      style: mapStyle,
      center: BAKU_CENTER,
      zoom: 11.3,
      attributionControl: { compact: true },
    });
    map.addControl(new NavigationControl({ showCompass: false }), 'bottom-right');
    map.on('load', () => {
      for (const id of ['shapes', 'walk', 'ride', 'stops', 'highlight', 'nav-done', 'accuracy']) {
        map.addSource(id, { type: 'geojson', data: EMPTY_FC });
      }
      map.addLayer({ id: 'shapes', type: 'line', source: 'shapes', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#93c5fd', 'line-opacity': 0.55, 'line-width': 3 } });
      map.addLayer({ id: 'stops', type: 'circle', source: 'stops', minzoom: 13.5, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 13.5, 3, 17, 6], 'circle-color': '#ffffff', 'circle-stroke-color': '#2563EB', 'circle-stroke-width': 2 } });
      map.addLayer({ id: 'walk', type: 'line', source: 'walk', paint: { 'line-color': WALK_COLOR, 'line-width': 3.5, 'line-dasharray': [0.1, 2], }, layout: { 'line-cap': 'round' } });
      map.addLayer({ id: 'ride-casing', type: 'line', source: 'ride', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 9 } });
      map.addLayer({
        id: 'ride', type: 'line', source: 'ride', layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': ['match', ['get', 'idx'], 0, BUS_COLORS[0], 1, BUS_COLORS[1], BUS_COLORS[2]], 'line-width': 5.5 },
      });
      map.addLayer({ id: 'nav-done', type: 'line', source: 'nav-done', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#94a3b8', 'line-width': 6, 'line-opacity': 0.9 } });
      map.addLayer({ id: 'accuracy', type: 'fill', source: 'accuracy', paint: { 'fill-color': '#2563EB', 'fill-opacity': 0.12 } });
      map.addLayer({ id: 'highlight', type: 'circle', source: 'highlight', paint: { 'circle-radius': 11, 'circle-color': '#06B6D4', 'circle-opacity': 0.25, 'circle-stroke-color': '#06B6D4', 'circle-stroke-width': 2.5 } });
      map.on('click', 'stops', (e) => {
        if (cb.current.pickMode) return;
        const id = e.features?.[0]?.properties?.id as string | undefined;
        if (id) cb.current.onStopClick(id);
      });
      map.on('mouseenter', 'stops', () => { if (!cb.current.pickMode) map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', 'stops', () => { map.getCanvas().style.cursor = cb.current.pickMode ? 'crosshair' : ''; });
      setReady(true);
    });
    map.on('click', (e) => {
      if (cb.current.pickMode) cb.current.onPick(e.lngLat.lat, e.lngLat.lng);
    });
    map.on('dragstart', (e) => {
      if ((e as unknown as { originalEvent?: unknown }).originalEvent) cb.current.onUserMoved();
    });
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      setReady(false);
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (map) map.getCanvas().style.cursor = pickMode ? 'crosshair' : '';
  }, [pickMode]);

  // bütün dayanacaqlar (kliklənə bilən)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    setData(map, 'stops', {
      type: 'FeatureCollection',
      features: stops.map((s) => ({
        type: 'Feature',
        properties: { id: s.id, name: s.name },
        geometry: { type: 'Point', coordinates: [s.lon, s.lat] },
      })),
    });
  }, [stops, ready]);

  // başlanğıc (yaşıl) / təyinat (qırmızı)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    endpointMarkers.current.forEach((m) => m.remove());
    endpointMarkers.current = [];
    const mk = (p: Place, color: string, label: string) => {
      const e = el('pin', label);
      e.style.background = color;
      endpointMarkers.current.push(new Marker({ element: e }).setLngLat([p.lon, p.lat]).addTo(map));
    };
    if (from) mk(from, START_COLOR, 'A');
    if (to) mk(to, END_COLOR, 'B');
    if (!itinerary) {
      if (from && to) {
        map.fitBounds([[Math.min(from.lon, to.lon), Math.min(from.lat, to.lat)], [Math.max(from.lon, to.lon), Math.max(from.lat, to.lat)]], { padding: padding(), maxZoom: 15, duration: 600 });
      } else if (from || to) {
        const p = (from ?? to)!;
        map.flyTo({ center: [p.lon, p.lat], zoom: 15, duration: 600 });
      }
    }
  }, [from, to, itinerary, ready]);

  // seçilmiş marşrut
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    legMarkers.current.forEach((m) => m.remove());
    legMarkers.current = [];
    if (!itinerary) {
      fitted.current = null;
      setData(map, 'walk', EMPTY_FC);
      setData(map, 'ride', EMPTY_FC);
      return;
    }
    const geo = itineraryToGeo(itinerary, routeShapes);
    setData(map, 'walk', geo.walk);
    setData(map, 'ride', geo.ride);
    for (const f of geo.points.features) {
      const p = f.properties as { kind: string; label: string };
      if (p.kind === 'alight') continue; // təyinat artıq qırmızı markerdir
      const g = f.geometry as GeoJSON.Point;
      const cls = p.kind === 'transfer' ? 'tag tag--transfer' : 'tag';
      legMarkers.current.push(
        new Marker({ element: el(cls, p.kind === 'transfer' ? '⇄ Dəyişmə' : p.label), anchor: 'bottom', offset: [0, -8] })
          .setLngLat(g.coordinates as [number, number])
          .addTo(map),
      );
    }
    if (geo.bounds && fitted.current !== itinerary) {
      fitted.current = itinerary;
      map.fitBounds(geo.bounds, { padding: padding(), maxZoom: 16, duration: 700 });
    }
  }, [itinerary, routeShapes, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (map && ready) setData(map, 'shapes', routeShapeCollection(routeShapes));
  }, [routeShapes, ready]);

  // fokus (addım / dayanacaq)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready || !focus) return;
    setData(map, 'highlight', focus.highlight
      ? { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [focus.highlight.lon, focus.highlight.lat] } }] }
      : EMPTY_FC);
    if (focus.bounds) map.fitBounds(focus.bounds, { padding: padding(), maxZoom: 17, duration: 700 });
    else if (focus.center) {
      const pad = padding();
      map.flyTo({ center: focus.center, zoom: focus.zoom ?? 16.5, duration: 700, padding: pad });
    }
  }, [focus, ready]);

  // istifadəçi mövqeyi (yalnız real GPS fix varsa)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    if (!user) {
      userMarker.current?.remove();
      userMarker.current = null;
      setData(map, 'accuracy', EMPTY_FC);
      return;
    }
    if (!userMarker.current) {
      const e = el('me');
      e.innerHTML = '<span class="me__arrow"></span><span class="me__dot"></span>';
      userMarker.current = new Marker({ element: e, rotationAlignment: 'map' }).setLngLat([user.lon, user.lat]).addTo(map);
    }
    userMarker.current.setLngLat([user.lon, user.lat]);
    const arrow = userMarker.current.getElement().querySelector('.me__arrow') as HTMLElement | null;
    if (arrow) {
      arrow.style.display = user.heading === null ? 'none' : 'block';
      if (user.heading !== null) arrow.style.transform = `rotate(${user.heading}deg)`;
    }
    setData(map, 'accuracy', user.accuracy ? ringPolygon(user.lat, user.lon, user.accuracy) : EMPTY_FC);
    if (follow) map.easeTo({ center: [user.lon, user.lat], zoom: Math.max(map.getZoom(), 16), duration: 600 });
  }, [user, follow, ready]);

  // gedilən / qalan yol
  useEffect(() => {
    const map = mapRef.current;
    if (map && ready) setData(map, 'nav-done', navSplit ? lineFC(navSplit.done) : EMPTY_FC);
  }, [navSplit, ready]);

  return <div ref={box} className="map" role="region" aria-label="Xəritə" />;
}
