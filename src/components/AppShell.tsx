import { useEffect, useMemo, useState } from 'react';
import { APP_VERSION, type AppDatabase, type PageId, type Permission, type User } from '../types';
import { NAV_ITEMS } from '../lib/constants';
import { hasPermission } from '../lib/permissions';
import Icon from './Icon';
import Logo from './Logo';
import { Avatar } from '../pages/shared';
import DashboardPage from '../pages/DashboardPage';
import POSPage from '../pages/POSPage';
import SalesPage from '../pages/SalesPage';
import { DeliveriesPage, OrdersPage, PaymentsPage } from '../pages/OrderPages';
import MenuPage from '../pages/MenuPage';
import InventoryPage from '../pages/InventoryPage';
import CategoriesPage from '../pages/CategoriesPage';
import CustomersPage from '../pages/CustomersPage';
import UsersPage from '../pages/UsersPage';
import ReportsPage from '../pages/ReportsPage';
import SettingsPage from '../pages/SettingsPage';
import type { Commit, Notify } from '../pages/pageTypes';

type Props = { db: AppDatabase; user: User; commit: Commit; notify: Notify; onLogout: () => void; defaultPage: PageId };
const canOpen = (user: User, page: Permission) => hasPermission(user, page) && (page !== 'users' || user.role === 'admin');
function pageFromHash(): PageId | null { const value = window.location.hash.slice(1); return NAV_ITEMS.some((item) => item.id === value) ? value as PageId : null; }

export default function AppShell({ db, user, commit, notify, onLogout, defaultPage }: Props) {
  const [page, setPage] = useState<PageId>(() => { const hash = pageFromHash(); return hash && canOpen(user, hash) ? hash : defaultPage; });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const navItems = useMemo(() => NAV_ITEMS.filter((item) => canOpen(user, item.id)), [user]);
  useEffect(() => {
    if (!canOpen(user, page)) { setPage(defaultPage); window.location.hash = defaultPage; }
  }, [user, page, defaultPage]);
  useEffect(() => {
    const handleHash = () => { const next = pageFromHash(); if (next && canOpen(user, next)) setPage(next); else if (next) { notify('You do not have permission to open this section.', 'error'); setPage(defaultPage); window.location.hash = defaultPage; } };
    const handleNavigate = (event: Event) => { const next = (event as CustomEvent<PageId>).detail; if (next && canOpen(user, next)) navigate(next); };
    window.addEventListener('hashchange', handleHash); window.addEventListener('restropos:navigate', handleNavigate);
    return () => { window.removeEventListener('hashchange', handleHash); window.removeEventListener('restropos:navigate', handleNavigate); };
  }, [user, defaultPage]);
  useEffect(() => { document.documentElement.dataset.theme = db.settings.theme; document.documentElement.style.setProperty('--primary', db.settings.primaryColor || '#ff7200'); document.documentElement.style.setProperty('--secondary', db.settings.secondaryColor || '#f45b00'); }, [db.settings.theme, db.settings.primaryColor, db.settings.secondaryColor]);
  useEffect(() => {
    const iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    const manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (!db.settings.logoDataUrl) { if (iconLink) iconLink.href = '/assets/favicon.png'; if (manifestLink) manifestLink.href = '/manifest.webmanifest'; return; }
    if (iconLink) iconLink.href = db.settings.logoDataUrl;
    if (!manifestLink) return;
    const iconType = db.settings.logoDataUrl.match(/^data:([^;]+)/)?.[1] || 'image/png';
    const manifest = { name: 'RestroPOS', short_name: 'RestroPOS', description: 'Local-first restaurant point of sale and management', version: APP_VERSION, start_url: '/', scope: '/', display: 'standalone', background_color: '#f8f8fa', theme_color: db.settings.primaryColor || '#ff7200', icons: [{ src: db.settings.logoDataUrl, sizes: '192x192', type: iconType, purpose: 'any maskable' }, { src: db.settings.logoDataUrl, sizes: '512x512', type: iconType, purpose: 'any maskable' }] };
    const url = URL.createObjectURL(new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' }));
    manifestLink.href = url;
    return () => { URL.revokeObjectURL(url); manifestLink.href = '/manifest.webmanifest'; };
  }, [db.settings.logoDataUrl, db.settings.primaryColor]);
  const navigate = (next: PageId) => { if (!canOpen(user, next)) { notify('You do not have permission to open this section.', 'error'); return; } setPage(next); setMobileNavOpen(false); window.location.hash = next; window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const activeTitle = NAV_ITEMS.find((item) => item.id === page)?.label || 'Dashboard';
  const props = { db, user, commit, notify, navigate };
  let screen;
  if (!canOpen(user, page)) screen = <div className="access-denied"><Icon name="shield" size={24}/><h2>Access restricted</h2><p>Your account does not have permission to view this section.</p></div>;
  else switch (page) {
    case 'dashboard': screen = <DashboardPage {...props}/>; break;
    case 'pos': screen = <POSPage {...props}/>; break;
    case 'sales': screen = <SalesPage {...props}/>; break;
    case 'orders': screen = <OrdersPage {...props}/>; break;
    case 'menu': screen = <MenuPage {...props}/>; break;
    case 'inventory': screen = <InventoryPage {...props}/>; break;
    case 'categories': screen = <CategoriesPage {...props}/>; break;
    case 'customers': screen = <CustomersPage {...props}/>; break;
    case 'users': screen = user.role === 'admin' ? <UsersPage {...props}/> : <div className="access-denied"><h2>Access restricted</h2><p>Only an administrator can manage local user accounts.</p></div>; break;
    case 'payments': screen = <PaymentsPage {...props}/>; break;
    case 'deliveries': screen = <DeliveriesPage {...props}/>; break;
    case 'reports': screen = <ReportsPage {...props}/>; break;
    case 'settings': screen = <SettingsPage {...props}/>; break;
    default: screen = <DashboardPage {...props}/>;
  }
  return <div className="app-shell">
    <div className={`mobile-nav-scrim ${mobileNavOpen ? 'visible' : ''}`} onClick={() => setMobileNavOpen(false)}/>
    <aside className={`sidebar ${mobileNavOpen ? 'mobile-open' : ''}`}>
      <div className="sidebar-brand"><Logo src={db.settings.logoDataUrl}/><div><strong>RestroPOS</strong><small>{db.settings.businessName || 'Local workspace'}</small></div><button className="sidebar-close icon-button" aria-label="Close menu" onClick={() => setMobileNavOpen(false)}><Icon name="close"/></button></div>
      <nav className="sidebar-nav">{navItems.map((item) => <button key={item.id} className={`sidebar-link ${page === item.id ? 'active' : ''}`} onClick={() => navigate(item.id)}><span className="sidebar-link-icon"><Icon name={item.icon} size={19}/></span><span>{item.label}</span></button>)}</nav>
      <div className="sidebar-bottom"><div className="sidebar-offline"><span className="online-dot"/><span>Local workspace</span><span className="offline-tag">Offline ready</span></div><div className="sidebar-profile"><Avatar name={user.fullName}/><div className="sidebar-user-info"><strong>{user.fullName}</strong><small>{user.role === 'admin' ? 'Administrator' : 'Cashier'}</small></div><button className="icon-button logout-button" aria-label="Sign out" title="Sign out" onClick={onLogout}><Icon name="logout" size={18}/></button></div></div>
    </aside>
    <main className="main-area"><header className="topbar"><button className="mobile-menu-button icon-button" aria-label="Open menu" onClick={() => setMobileNavOpen(true)}><Icon name="menu"/></button><div className="topbar-title"><span>{db.settings.businessName || 'RestroPOS'}</span><strong>{activeTitle}</strong></div><div className="topbar-actions"><span className="topbar-date">{new Intl.DateTimeFormat('en-PK', { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date())}</span><button className="topbar-theme-button icon-button" title={db.settings.theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'} onClick={() => commit((current) => ({ ...current, settings: { ...current.settings, theme: current.settings.theme === 'light' ? 'dark' : 'light' } }))}><Icon name={db.settings.theme === 'light' ? 'moon' : 'sun'} size={18}/></button><div className="topbar-user"><Avatar name={user.fullName} size="sm"/><span>{user.fullName.split(' ')[0]}</span></div></div></header><div className="main-content">{screen}</div><footer className="app-footer"><span>© {new Date().getFullYear()} {db.settings.businessName || 'RestroPOS'}</span><span className="app-footer-meta"><span className="app-footer-status"><span className="online-dot"/>Local data · no cloud sync</span><small className="app-version" aria-label={`RestroPOS version ${APP_VERSION}`}>v{APP_VERSION}</small></span></footer></main>
  </div>;
}
