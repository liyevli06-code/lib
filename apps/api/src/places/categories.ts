import type { PlaceCategory } from '@smartroute/core';

export const CATEGORY_LABEL: Record<PlaceCategory, string> = {
  university: 'Universitet',
  school: 'Təhsil',
  metro: 'Metro',
  bus_stop: 'Avtobus dayanacağı',
  train: 'Dəmir yolu',
  airport: 'Hava limanı',
  mall: 'Ticarət mərkəzi',
  street: 'Küçə',
  hospital: 'Səhiyyə',
  park: 'Park',
  hotel: 'Otel',
  food: 'Yeməkxana',
  government: 'Dövlət qurumu',
  landmark: 'Görməli yer',
  building: 'Bina',
  place: 'Məkan',
};

/** OSM key/value cütünü SmartRoute kateqoriyasına çevirir. */
export function classify(key: string | undefined, value: string | undefined): PlaceCategory {
  const k = key ?? '';
  const v = value ?? '';
  if (k === 'amenity') {
    if (['university', 'college'].includes(v)) return 'university';
    if (['school', 'kindergarten', 'language_school'].includes(v)) return 'school';
    if (['hospital', 'clinic', 'doctors', 'pharmacy', 'dentist'].includes(v)) return 'hospital';
    if (['bus_station'].includes(v)) return 'bus_stop';
    if (['restaurant', 'cafe', 'fast_food', 'bar', 'pub', 'food_court'].includes(v)) return 'food';
    if (['townhall', 'courthouse', 'police', 'public_building'].includes(v)) return 'government';
    return 'place';
  }
  if (k === 'railway') {
    if (['subway', 'subway_entrance'].includes(v)) return 'metro';
    if (['station', 'halt', 'tram_stop'].includes(v)) return v === 'tram_stop' ? 'bus_stop' : 'train';
    return 'train';
  }
  if (k === 'station' && v === 'subway') return 'metro';
  if (k === 'public_transport' || k === 'highway') {
    if (k === 'highway' && v === 'bus_stop') return 'bus_stop';
    if (k === 'public_transport') return v === 'station' ? 'train' : 'bus_stop';
    return 'street';
  }
  if (k === 'aeroway') return 'airport';
  if (k === 'shop') return v === 'mall' ? 'mall' : 'place';
  if (k === 'building') {
    if (['university', 'college'].includes(v)) return 'university';
    if (['retail', 'commercial'].includes(v)) return 'mall';
    if (['train_station'].includes(v)) return 'train';
    return 'building';
  }
  if (k === 'tourism') return ['hotel', 'hostel', 'guest_house', 'motel', 'apartment'].includes(v) ? 'hotel' : 'landmark';
  if (k === 'leisure') return ['park', 'garden', 'playground'].includes(v) ? 'park' : 'place';
  if (k === 'historic') return 'landmark';
  if (k === 'office') return 'government';
  if (k === 'place') return ['house', 'building'].includes(v) ? 'building' : 'place';
  return 'place';
}
