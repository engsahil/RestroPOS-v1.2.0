import { emptyDatabase } from './constants';
import { APP_VERSION, SCHEMA_VERSION, type AppDatabase } from '../types';

const DB_KEY = 'restropos.localdb';
export const DB_EVENT = 'restropos:database-updated';

function migrate(raw: Partial<AppDatabase> & Record<string, unknown>): AppDatabase {
  const base = emptyDatabase();
  const settings = { ...base.settings, ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}) };
  const db: AppDatabase = {
    ...base,
    ...raw,
    schemaVersion: SCHEMA_VERSION,
    appVersion: APP_VERSION,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    users: Array.isArray(raw.users) ? raw.users as AppDatabase['users'] : [],
    categories: Array.isArray(raw.categories) ? raw.categories as AppDatabase['categories'] : [],
    products: Array.isArray(raw.products) ? raw.products as AppDatabase['products'] : [],
    customers: Array.isArray(raw.customers) ? raw.customers as AppDatabase['customers'] : [],
    inventory: Array.isArray(raw.inventory) ? raw.inventory as AppDatabase['inventory'] : [],
    stockMovements: Array.isArray(raw.stockMovements) ? raw.stockMovements as AppDatabase['stockMovements'] : [],
    transactions: Array.isArray(raw.transactions) ? raw.transactions as AppDatabase['transactions'] : [],
    settings: {
      ...settings,
      units: Array.isArray(settings.units) ? settings.units : base.settings.units,
      paymentMethods: Array.isArray(settings.paymentMethods) ? settings.paymentMethods : base.settings.paymentMethods,
      bannerImages: Array.isArray(settings.bannerImages) ? settings.bannerImages : [],
    },
  };
  return db;
}

export function readDatabase(): AppDatabase {
  try {
    const value = localStorage.getItem(DB_KEY);
    if (!value) return emptyDatabase();
    const parsed = JSON.parse(value);
    if (!parsed || typeof parsed !== 'object') throw new Error('Database is not an object');
    return migrate(parsed as Partial<AppDatabase> & Record<string, unknown>);
  } catch (error) {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) localStorage.setItem(`${DB_KEY}.recovery.${Date.now()}`, raw);
    } catch { /* best-effort recovery copy */ }
    console.error('RestroPOS local data could not be read safely.', error);
    return emptyDatabase();
  }
}

export function writeDatabase(db: AppDatabase): void {
  const next: AppDatabase = { ...db, schemaVersion: SCHEMA_VERSION, appVersion: APP_VERSION, updatedAt: new Date().toISOString() };
  const serialized = JSON.stringify(next);
  try {
    localStorage.setItem(DB_KEY, serialized);
    window.dispatchEvent(new CustomEvent(DB_EVENT, { detail: { updatedAt: next.updatedAt } }));
  } catch (error) {
    const message = error instanceof DOMException && (error.name === 'QuotaExceededError' || error.code === 22)
      ? 'Browser storage is full. Export a backup and remove large images before saving more data.'
      : 'Could not save local data. Check browser storage settings and try again.';
    throw new Error(message);
  }
}

export function estimateStorageBytes(db: AppDatabase): number {
  try { return new Blob([JSON.stringify(db)]).size; } catch { return 0; }
}

export function getStorageUsage(): { used: number; quota?: number } {
  const used = new Blob([localStorage.getItem(DB_KEY) || '']).size;
  return { used };
}

export function restoreDatabase(db: AppDatabase): void {
  writeDatabase(migrate(db as AppDatabase & Record<string, unknown>));
}

export function databaseKeyForDiagnostics(): string { return DB_KEY; }
