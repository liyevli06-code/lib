import type { ReactNode } from 'react';

interface Props {
  /** missing: mənbədə məlumat yoxdur; estimate: hesablanmış təxmini dəyər */
  kind: 'missing' | 'estimate';
  children?: ReactNode;
  title?: string;
}

/** Real olmayan və ya çatışmayan məlumatı istifadəçiyə açıq göstərən işarə. */
export function DataFlag({ kind, children, title }: Props) {
  const text = children ?? (kind === 'missing' ? 'məlumat yoxdur' : 'təxmini');
  return (
    <span className={`flag flag--${kind}`} title={title}>
      {text}
    </span>
  );
}
