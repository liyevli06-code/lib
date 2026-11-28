const PATHS = {
  search: 'M21 21l-4.3-4.3M10.5 18a7.5 7.5 0 110-15 7.5 7.5 0 010 15z',
  gps: 'M12 2v3M12 19v3M2 12h3M19 12h3M12 17a5 5 0 100-10 5 5 0 000 10z',
  swap: 'M7 4v14m0 0l-3-3m3 3l3-3M17 20V6m0 0l-3 3m3-3l3 3',
  bus: 'M5 16V6a2 2 0 012-2h10a2 2 0 012 2v10M5 16h14M5 16v2h3v-2m8 0v2h3v-2M5 11h14M8.5 13.5h.01M15.5 13.5h.01',
  walk: 'M13 4a1.5 1.5 0 110 3 1.5 1.5 0 010-3zM10 21l2-6-2-2 1-5 3 3 3 1M10 8l-3 3 1 3',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3z',
  pin: 'M12 21s7-6.2 7-11.5A7 7 0 005 9.5C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  chevron: 'M6 9l6 6 6-6',
  close: 'M6 6l12 12M18 6L6 18',
  access: 'M12 4a1.5 1.5 0 110 3 1.5 1.5 0 010-3zM9 9h6l-1 5h4l1 5M9 9l-1 7a4 4 0 107 3',
  clock: 'M12 7v5l3 2M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  arrow: 'M5 12h14m-5-5l5 5-5 5',
  university: 'M22 10L12 5 2 10l10 5 10-5zM6 12v5c3 2 9 2 12 0v-5',
  metro: 'M8 3h8a3 3 0 013 3v9a3 3 0 01-3 3H8a3 3 0 01-3-3V6a3 3 0 013-3zM5 11h14M8 21l2-3m6 3l-2-3M9 14.5h.01M15 14.5h.01',
  train: 'M7 3h10a2 2 0 012 2v10a4 4 0 01-4 4H9a4 4 0 01-4-4V5a2 2 0 012-2zM5 10h14M9 19l-2 2m10-2l2 2M9 14h.01M15 14h.01',
  mall: 'M6 7h12l1 13H5L6 7zM9 7a3 3 0 016 0',
  street: 'M4 20L9 4m6 0l5 16M12 6v2m0 4v2m0 4v2',
  airport: 'M2 16l8-3V6a2 2 0 014 0v7l8 3v2l-8-1.5V20l2 1.5V23l-4-1-4 1v-1.5l2-1.5v-4.5L2 18v-2z',
  hospital: 'M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2zM12 8v8M8 12h8',
  park: 'M12 22v-6M12 16a5 5 0 01-4-8 4 4 0 018 0 5 5 0 01-4 8z',
  hotel: 'M3 18V8M3 14h18v4M21 14v-2a3 3 0 00-3-3h-7v5M7 11.5h.01',
  food: 'M7 3v8M5 3v5a2 2 0 004 0V3M7 11v10M17 21V3c-2 1-3.5 3.5-3.5 7H17',
  building: 'M4 21V5l8-2 8 2v16M9 21v-4h6v4M8 9h.01M12 9h.01M16 9h.01M8 13h.01M12 13h.01M16 13h.01',
  landmark: 'M3 21h18M5 21V10m14 11V10M9 21V10m6 11V10M3 10l9-6 9 6',
  history: 'M3 12a9 9 0 109-9 9 9 0 00-6.4 2.6L3 8M3 3v5h5M12 7v5l3 2',
  info: 'M12 8h.01M11 12h1v5h1M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
} as const;

export type IconName = keyof typeof PATHS;

interface Props {
  name: IconName;
  size?: number;
  className?: string;
}

export function Icon({ name, size = 18, className }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
