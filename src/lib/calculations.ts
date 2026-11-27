import type { AppDatabase, Transaction } from '../types';

export const money = (value: number, currency = 'PKR') => new Intl.NumberFormat('en-PK', { style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(Number.isFinite(value) ? value : 0);
export const compactMoney = (value: number) => new Intl.NumberFormat('en-PK', { notation: 'compact', maximumFractionDigits: 1 }).format(Number.isFinite(value) ? value : 0);
export const dateTime = (value: string) => new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
export const dateOnly = (value: string) => new Intl.DateTimeFormat('en-PK', { dateStyle: 'medium' }).format(new Date(value));
export const dayKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export const isSameDay = (a: Date, b: Date) => dayKey(a) === dayKey(b);
export const isValidDate = (value: unknown) => typeof value === 'string' && Number.isFinite(new Date(value).getTime());

export function completedSales(transactions: Transaction[]): Transaction[] {
  return transactions.filter((t) => t.status !== 'cancelled' && t.status !== 'refunded');
}

export function getLastSevenDays(db: AppDatabase) {
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (6 - index));
    const key = dayKey(date);
    const records = completedSales(db.transactions).filter((t) => dayKey(new Date(t.createdAt)) === key);
    const sales = records.reduce((sum, t) => sum + t.total, 0);
    return { key, date, label: new Intl.DateTimeFormat('en', { weekday: 'short' }).format(date), sales, orders: records.length, average: records.length ? sales / records.length : 0 };
  });
  return { days, totalSales: days.reduce((sum, day) => sum + day.sales, 0), totalOrders: days.reduce((sum, day) => sum + day.orders, 0) };
}

export function dashboardMetrics(db: AppDatabase) {
  const today = new Date();
  const todaySales = completedSales(db.transactions).filter((t) => isSameDay(new Date(t.createdAt), today));
  const pendingDeliveries = db.transactions.filter((t) => t.orderType === 'delivery' && t.status !== 'cancelled' && !['delivered', 'cancelled'].includes(t.orderStatus)).length;
  return {
    totalSales: todaySales.reduce((sum, t) => sum + t.total, 0),
    totalOrders: todaySales.length,
    totalCustomers: db.customers.length,
    pendingDeliveries,
  };
}

export function totalsForCart(lines: { quantity: number; unitPrice: number }[], discountPercent: number, taxRate: number, deliveryFee: number) {
  const subtotal = lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0);
  const discountAmount = Math.min(subtotal, subtotal * Math.max(0, Math.min(discountPercent, 100)) / 100);
  const taxable = Math.max(0, subtotal - discountAmount);
  const taxAmount = taxable * Math.max(0, taxRate) / 100;
  return { subtotal, discountAmount, taxAmount, deliveryFee: Math.max(0, deliveryFee), total: taxable + taxAmount + Math.max(0, deliveryFee) };
}

export function averageSale(records: Transaction[]) {
  const sales = completedSales(records);
  return sales.length ? sales.reduce((sum, t) => sum + t.total, 0) / sales.length : 0;
}
