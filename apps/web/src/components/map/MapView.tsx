import { Map as MlMap, Marker, NavigationControl, setWorkerUrl, type GeoJSONSource } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef, useState } from 'react';
import type { Itinerary, Route } from '@smartroute/core/types';
import type { NearbyStop } from '../../lib/api';
import { EMPTY_FC, itineraryToGeo, routeShapeCollection } from '../../lib/geojson';
import type { Place } from '../../hooks/usePlanner';
import type { PickMode } from '../search/SearchPanel';
import { BAKU_CENTER, mapStyle } from './map-style';

interface Props {
  from: Place | null;
  to: Place | null;
  itinerary: Itinerary | null;
  routeShapes: Route[];
  nearby: NearbyStop[] | null;
  focus: { lat: number; lon: number } | null;
  pickMode: PickMode;
  onPick: (lat: number, lon: number) => void;
}

// Worker faylını Vite-ın özü verir (dev və build üçün eyni davranış).
setWorkerUrl(workerUrl);

const el = (cls: string, text?: string) => {
  const d = document.createElement('div');
  d.className = cls;
  if (text) d.textContent = text;
  return d;
};

const setData = (map: MlMap, id: string, data: GeoJSON.FeatureCollection) =>
  (map.getSource(id) as GeoJSONSource | undefined)?.setData(data);

export function MapView({ from, to, itinerary, routeShapes, nearby, focus, pickMode, onPick }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const [ready, setReady] = useState(false);
  const endpointMarkers = useRef<Marker[]>([]);
  const legMarkers = useRef<Marker[]>([]);
  const pickRef = useRef<{ mode: PickMode; cb: Props['onPick'] }>({ mode: pickMode, cb: onPick });
  pickRef.current = { mode: pickMode, cb: onPick };

  // Xəritənin qurulması (bir dəfə)
  useEffect(() => {
    if (!box.current) return;
    const map = new MlMap({
      container: box.current,
      style: mapStyle,
      center: BAKU_CENTER,
      zoom: 11.3,
      attributionControl: { compact: true },
    });
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    map.on('load', () => {
      map.addSource('shapes', { type: 'geojson', data: EMPTY_FC });
      map.addSource('walk', { type: 'geojson', data: EMPTY_FC });
      map.addSource('ride', { type: 'geojson', data: EMPTY_FC });
      map.addSource('nearby', { type: 'geojson', data: EMPTY_FC });
      map.addLayer({
        id: 'shapes',
        type: 'line',
        source: 'shapes',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#60a5fa', 'line-opacity': 0.35, 'line-width': 3 },
      });
      map.addLayer({
        id: 'walk',
        type: 'line',
        source: 'walk',
        paint: { 'line-color': '#0b1536', 'line-width': 3, 'line-dasharray': [1.2, 1.6] },
      });
      map.addLayer({
        id: 'ride-casing',
        type: 'line',
        source: 'ride',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#0b1536', 'line-width': 8 },
      });
      map.addLayer({
        id: 'ride',
        type: 'line',
        source: 'ride',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#3b82f6', 'line-width': 5 },
      });
      map.addLayer({
        id: 'nearby',
        type: 'circle',
        source: 'nearby',
        paint: {
          'circle-radius': 6,
          'circle-color': '#ffffff',
          'circle-stroke-color': '#2563eb',
          'circle-stroke-width': 3,
        },
      });
      setReady(true);
    });
    map.on('click', (e) => {
      const { mode, cb } = pickRef.current;
      if (mode) cb(e.lngLat.lat, e.lngLat.lng);
    });
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      setReady(false);
    };
  }, []);

  // Seçim rejimində kursor
  useEffect(() => {
    const map = mapRef.current;
    if (map) map.getCanvas().style.cursor = pickMode ? 'crosshair' : '';
  }, [pickMode]);

  // Başlanğıc / təyinat markerləri
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    endpointMarkers.current.forEach((m) => m.remove());
    endpointMarkers.current = [];
    if (from) {
      endpointMarkers.current.push(
        new Marker({ element: el('pin pin--from', 'A') }).setLngLat([from.lon, from.lat]).addTo(map),
      );
    }
    if (to) {
      endpointMarkers.current.push(
        new Marker({ element: el('pin pin--to', 'B') }).setLngLat([to.lon, to.lat]).addTo(map),
      );
    }
    if (from && to && !itinerary) {
      map.fitBounds(
        [
          [Math.min(from.lon, to.lon), Math.min(from.lat, to.lat)],
          [Math.max(from.lon, to.lon), Math.max(from.lat, to.lat)],
        ],
        { padding: 80, maxZoom: 15, duration: 600 },
      );
    } else if (from && !to && !itinerary) {
      map.flyTo({ center: [from.lon, from.lat], zoom: 15, duration: 600 });
    } else if (to && !from && !itinerary) {
      map.flyTo({ center: [to.lon, to.lat], zoom: 15, duration: 600 });
    }
  }, [from, to, itinerary, ready]);

  // Seçilmiş marşrutun qatları
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    legMarkers.current.forEach((m) => m.remove());
    legMarkers.current = [];
    if (!itinerary) {
      setData(map, 'walk', EMPTY_FC);
      setData(map, 'ride', EMPTY_FC);
      return;
    }
    const geo = itineraryToGeo(itinerary);
    setData(map, 'walk', geo.walk);
    setData(map, 'ride', geo.ride);
    for (const f of geo.points.features) {
      const p = f.properties as { kind: string; label: string };
      const g = f.geometry as GeoJSON.Point;
      legMarkers.current.push(
        new Marker({ element: el(`tag tag--${p.kind}`, p.label), anchor: 'bottom', offset: [0, -6] })
          .setLngLat(g.coordinates as [number, number])
          .addTo(map),
      );
    }
    if (geo.bounds) map.fitBounds(geo.bounds, { padding: { top: 90, bottom: 90, left: 60, right: 60 }, maxZoom: 16, duration: 700 });
  }, [itinerary, ready]);

  // Real yol xətləri (solğun)
  useEffect(() => {
    const map = mapRef.current;
    if (map && ready) setData(map, 'shapes', routeShapeCollection(routeShapes));
  }, [routeShapes, ready]);

  // Yaxınlıqdakı dayanacaqlar
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    setData(map, 'nearby', {
      type: 'FeatureCollection',
      features: (nearby ?? []).map((n) => ({
        type: 'Feature',
        properties: { name: n.stop.name },
        geometry: { type: 'Point', coordinates: [n.stop.lon, n.stop.lat] },
      })),
    });
  }, [nearby, ready]);

  // Seçilmiş dayanacağa fokus
  useEffect(() => {
    const map = mapRef.current;
    if (map && ready && focus) map.flyTo({ center: [focus.lon, focus.lat], zoom: 17, duration: 700 });
  }, [focus, ready]);

  return <div ref={box} className="map" role="region" aria-label="Xəritə" />;
}
