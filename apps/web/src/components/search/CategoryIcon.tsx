import type { PlaceCategory } from '@smartroute/core/types';
import { Icon, type IconName } from '../ui/Icon';

const MAP: Record<PlaceCategory, IconName> = {
  university: 'university',
  school: 'university',
  metro: 'metro',
  bus_stop: 'bus',
  train: 'train',
  airport: 'airport',
  mall: 'mall',
  street: 'street',
  hospital: 'hospital',
  park: 'park',
  hotel: 'hotel',
  food: 'food',
  government: 'landmark',
  landmark: 'landmark',
  building: 'building',
  place: 'pin',
};

export function CategoryIcon({ category }: { category: PlaceCategory }) {
  return (
    <span className={`cat cat--${category}`} aria-hidden="true">
      <Icon name={MAP[category]} size={18} />
    </span>
  );
}
