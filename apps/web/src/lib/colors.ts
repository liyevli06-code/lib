/** Marşrut rəngləri: 1-ci avtobus göy, 2-ci başqa göy tonu, 3-cü indigo. */
export const BUS_COLORS = ['#2563EB', '#0EA5E9', '#6366F1'] as const;
export const busColor = (rideIndex: number) => BUS_COLORS[rideIndex % BUS_COLORS.length];
export const WALK_COLOR = '#64748B';
export const START_COLOR = '#10B981';
export const END_COLOR = '#EF4444';
