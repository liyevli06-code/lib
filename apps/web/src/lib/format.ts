export const fmtMin = (min: number): string => {
  const m = Math.max(1, Math.round(min));
  if (m < 60) return `${m} dəq`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r === 0 ? `${h} saat` : `${h} saat ${r} dəq`;
};

export const fmtMeters = (m: number): string =>
  m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(m / 10) * 10} m`;

export const fmtFare = (azn: number): string => `${azn.toFixed(2)} AZN`;

export const stopName = (name: string | null | undefined): string => name ?? 'Adsız dayanacaq';

export const shortAddress = (name: string | null | undefined): string => {
  if (!name) return '';
  return name.split(',').slice(0, 2).join(',').trim();
};

export const fmtDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('az-Latn-AZ', { day: 'numeric', month: 'long', year: 'numeric' });
