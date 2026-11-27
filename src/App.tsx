import { useCallback, useMemo, useRef, useState } from 'react';
import type { AppDatabase, BusinessSettings, PageId, User } from './types';
import { APP_VERSION } from './types';
import { readDatabase, writeDatabase } from './lib/store';
import { hasPermission } from './lib/permissions';
import { hashPassword, verifyPassword } from './lib/security';
import { makeId } from './lib/ids';
import AuthScreen from './components/AuthScreen';
import SetupScreen from './components/SetupScreen';
import ErrorBoundary from './components/ErrorBoundary';
import AppShell from './components/AppShell';

type Toast = { id: number; message: string; tone: 'success' | 'error' | 'info' };

export default function App() {
  const [db, setDb] = useState<AppDatabase>(() => readDatabase());
  const dbRef = useRef(db);
  const [userId, setUserId] = useState<string | null>(() => sessionStorage.getItem('restropos.session') || localStorage.getItem('restropos.remembered-session'));
  const [authMode, setAuthMode] = useState<'signup' | 'login'>(() => readDatabase().users.length === 0 ? 'signup' : 'login');
  const [loginPrefill, setLoginPrefill] = useState('');
  const [toasts, setToasts] = useState<Toast[]>([]);
  const user = useMemo(() => db.users.find((account) => account.id === userId && account.active) || null, [db.users, userId]);
  const notify = useCallback((message: string, tone: Toast['tone'] = 'info') => {
    const id = Date.now() + Math.random(); setToasts((current) => [...current, { id, message, tone }]);
    window.setTimeout(() => setToasts((current) => current.filter((item) => item.id !== id)), 3600);
  }, []);
  const commit = useCallback((updater: (current: AppDatabase) => AppDatabase): boolean => {
    const current = dbRef.current;
    const next = { ...updater(current), updatedAt: new Date().toISOString() };
    try { writeDatabase(next); dbRef.current = next; setDb(next); return true; }
    catch (error) { notify(error instanceof Error ? error.message : 'Could not save local data.', 'error'); return false; }
  }, [notify]);
  const saveSession = (id: string, remember: boolean) => {
    if (remember) { localStorage.setItem('restropos.remembered-session', id); sessionStorage.removeItem('restropos.session'); }
    else { sessionStorage.setItem('restropos.session', id); localStorage.removeItem('restropos.remembered-session'); }
    setUserId(id);
  };
  const signup = async (fullName: string, businessName: string, password: string) => {
    if (db.users.length) throw new Error('An administrator account already exists. Sign in to continue.');
    const credential = await hashPassword(password);
    const createdAt = new Date().toISOString();
    const owner: User = { id: makeId('user'), fullName, username: fullName.trim().toLowerCase(), role: 'admin', active: true, passwordSalt: credential.salt, passwordHash: credential.hash, permissions: {}, createdAt };
    const next: AppDatabase = { ...db, appVersion: APP_VERSION, updatedAt: new Date().toISOString(), users: [owner], settings: { ...db.settings, businessName, setupComplete: false } };
    writeDatabase(next); dbRef.current = next; setDb(next); saveSession(owner.id, true); notify('Administrator account created.', 'success');
  };
  const login = async (identifier: string, password: string, remember: boolean) => {
    const normalized = identifier.trim().toLowerCase();
    const account = db.users.find((item) => item.active && (item.username.toLowerCase() === normalized || item.email?.toLowerCase() === normalized || item.fullName.toLowerCase() === normalized));
    if (!account || !(await verifyPassword(password, account.passwordSalt, account.passwordHash))) throw new Error('The username or password is incorrect.');
    const next = { ...db, updatedAt: new Date().toISOString(), users: db.users.map((item) => item.id === account.id ? { ...item, lastLoginAt: new Date().toISOString() } : item) };
    writeDatabase(next); dbRef.current = next; setDb(next); saveSession(account.id, remember); notify(`Signed in as ${account.fullName}.`, 'success');
  };
  const logout = () => { setLoginPrefill(user?.username || ''); localStorage.removeItem('restropos.remembered-session'); sessionStorage.removeItem('restropos.session'); setUserId(null); setAuthMode('login'); notify('You have signed out.', 'info'); };
  const saveSetup = (settings: BusinessSettings) => { const saved = commit((current) => ({ ...current, settings: { ...settings, setupComplete: true } })); if (saved) notify('Restaurant setup saved.', 'success'); return saved; };
  const firstPage = (account: User): PageId => {
    const start = account.role === 'admin' ? 'dashboard' : 'pos';
    if (hasPermission(account, start)) return start;
    return (['pos', 'dashboard', 'sales', 'orders', 'menu', 'customers', 'inventory', 'payments', 'deliveries', 'reports', 'categories', 'settings'] as PageId[]).find((page) => hasPermission(account, page)) || 'pos';
  };
  const clearToasts = (id: number) => setToasts((current) => current.filter((item) => item.id !== id));

  return <ErrorBoundary>
    {!user ? <AuthScreen mode={db.users.length ? 'login' : authMode} prefill={loginPrefill} onModeChange={setAuthMode} onSignup={signup} onLogin={login}/> : !db.settings.setupComplete && user.role === 'admin' ? <SetupScreen initial={db.settings} onSave={saveSetup}/> : <AppShell db={db} user={user} commit={commit} notify={notify} onLogout={logout} defaultPage={firstPage(user)}/>}
    <div className="toast-stack" aria-live="polite">{toasts.map((toast) => <div className={`toast toast-${toast.tone}`} key={toast.id}><span className="toast-mark">{toast.tone === 'success' ? '✓' : toast.tone === 'error' ? '!' : 'i'}</span><span>{toast.message}</span><button aria-label="Dismiss notification" onClick={() => clearToasts(toast.id)}>×</button></div>)}</div>
  </ErrorBoundary>;
}
