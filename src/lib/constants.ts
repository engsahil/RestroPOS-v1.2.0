import { APP_VERSION, type AppDatabase, type Permission } from '../types';

export const DEFAULT_SETTINGS = {
  businessName: '', phone: '', email: '', address: '', theme: 'light' as const,
  primaryColor: '#ff7200', secondaryColor: '#f45b00', taxRate: 0,
  defaultOrderType: 'dine-in' as const, defaultPaymentMethod: 'Cash',
  lowStockThreshold: 5, units: ['kg', 'g', 'L', 'ml', 'pcs', 'pack'],
  paymentMethods: ['Cash', 'Card', 'Bank Transfer', 'Other'],
  receiptWidth: '80mm' as const, receiptShowLogo: true, receiptFooter: 'Thank you for dining with us!',
  deliveryCharge: 0, bannerImages: [], setupComplete: false,
};

export const emptyDatabase = (): AppDatabase => ({
  schemaVersion: 1,
  appVersion: APP_VERSION,
  updatedAt: new Date().toISOString(),
  users: [], categories: [], products: [], customers: [], inventory: [], stockMovements: [], transactions: [],
  settings: { ...DEFAULT_SETTINGS },
});

export const NAV_ITEMS: { id: Permission; label: string; icon: string; group?: string }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'grid' },
  { id: 'pos', label: 'POS', icon: 'shopping-bag' },
  { id: 'sales', label: 'Sales', icon: 'chart' },
  { id: 'orders', label: 'Orders', icon: 'clipboard' },
  { id: 'menu', label: 'Menu', icon: 'book' },
  { id: 'inventory', label: 'Inventory', icon: 'box' },
  { id: 'categories', label: 'Categories', icon: 'layers' },
  { id: 'customers', label: 'Customers', icon: 'users' },
  { id: 'users', label: 'Users', icon: 'user-cog' },
  { id: 'payments', label: 'Payments', icon: 'credit-card' },
  { id: 'deliveries', label: 'Deliveries', icon: 'truck' },
  { id: 'reports', label: 'Reports', icon: 'file-chart' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];
