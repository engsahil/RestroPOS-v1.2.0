import type { ReactNode } from 'react';
import Icon from '../components/Icon';

export function PageTitle({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return <div className="page-heading"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{action && <div className="page-heading-actions">{action}</div>}</div>;
}

export function EmptyState({ icon = 'box', title, body, action }: { icon?: string; title: string; body?: string; action?: ReactNode }) {
  return <div className="empty-state"><div className="empty-icon"><Icon name={icon} size={24}/></div><h3>{title}</h3>{body && <p>{body}</p>}{action}</div>;
}

export function StatusPill({ value }: { value: string }) {
  const normalized = value.toLowerCase().replaceAll('_', '-').replaceAll(' ', '-');
  const className = ['paid', 'completed', 'delivered', 'ready', 'confirmed', 'active'].includes(normalized) ? 'success'
    : ['pending', 'partial', 'preparing', 'out-for-delivery', 'unpaid'].includes(normalized) ? 'warning'
      : ['cancelled', 'refunded', 'inactive', 'failed'].includes(normalized) ? 'danger' : 'neutral';
  return <span className={`status-pill ${className}`}>{value.replaceAll('-', ' ')}</span>;
}

export function SearchInput({ value, onChange, placeholder = 'Search' }: { value: string; onChange: (value: string) => void; placeholder?: string }) {
  return <label className="search-field"><Icon name="search" size={17}/><input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder}/></label>;
}

export function MetricCard({ label, value, icon, accent, hint }: { label: string; value: string; icon: string; accent: string; hint?: string }) {
  return <article className="metric-card"><div className="metric-top"><span>{label}</span><span className={`metric-icon ${accent}`}><Icon name={icon} size={19}/></span></div><strong>{value}</strong>{hint && <small>{hint}</small>}</article>;
}

export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'R';
  return <span className={`avatar avatar-${size}`} aria-label={name}>{initials}</span>;
}
