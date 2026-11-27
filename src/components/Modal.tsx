import type { ReactNode } from 'react';
import Icon from './Icon';

type Props = { title: string; onClose: () => void; children: ReactNode; wide?: boolean; className?: string };
export default function Modal({ title, onClose, children, wide, className = '' }: Props) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className={`modal-card ${wide ? 'modal-wide' : ''} ${className}`} role="dialog" aria-modal="true" aria-label={title}>
      <header className="modal-header"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close"><Icon name="close" /></button></header>
      <div className="modal-content">{children}</div>
    </section>
  </div>;
}
