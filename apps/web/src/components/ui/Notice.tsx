import type { ReactNode } from 'react';
import { Icon } from './Icon';

interface Props {
  tone?: 'info' | 'warn' | 'error';
  title?: string;
  children: ReactNode;
}

export function Notice({ tone = 'info', title, children }: Props) {
  return (
    <div className={`notice notice--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon name="info" size={18} className="notice__icon" />
      <div>
        {title && <strong className="notice__title">{title}</strong>}
        <div className="notice__body">{children}</div>
      </div>
    </div>
  );
}
