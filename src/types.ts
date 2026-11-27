export const APP_VERSION = '1.2.0';
export const SCHEMA_VERSION = 1;

export const PERMISSIONS = [
  'dashboard', 'pos', 'sales', 'orders', 'menu', 'inventory', 'categories', 'customers',
  'users', 'payments', 'deliveries', 'reports', 'import', 'export', 'settings',
] as const;
export type Permission = typeof PERMISSIONS[number];
export type Role = 'admin' | 'cashier';
export type Theme = 'light' | 'dark';
export type OrderType = 'dine-in' | 'takeaway' | 'delivery';
export type PaymentStatus = 'paid' | 'unpaid' | 'partial' | 'refunded';
export type SaleStatus = 'completed' | 'cancelled' | 'refunded';
export type OrderStatus = 'pending' | 'confirmed' | 'preparing' | 'ready' | 'out-for-delivery' | 'delivered' | 'cancelled';

export interface User {
  id: string;
  fullName: string;
  username: string;
  email?: string;
  role: Role;
  active: boolean;
  passwordSalt: string;
  passwordHash: string;
  permissions: Partial<Record<Permission, boolean>>;
  createdAt: string;
  lastLoginAt?: string;
}

export interface Category {
  id: string;
  name: string;
  parentId: string | null;
  image?: string;
  enabled: boolean;
  sortOrder: number;
  createdAt: string;
  legacyData?: Record<string, unknown>;
}

export interface ProductVariant {
  id: string;
  name: string;
  sku: string;
  sellingPrice: number;
  costPrice: number;
  available: boolean;
}

export interface Product {
  id: string;
  name: string;
  image?: string;
  sku: string;
  barcode?: string;
  description?: string;
  categoryId: string;
  sellingPrice: number;
  costPrice: number;
  variants: ProductVariant[];
  available: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  legacyData?: Record<string, unknown>;
}

export interface Customer {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  createdAt: string;
  legacyData?: Record<string, unknown>;
}

export interface InventoryItem {
  id: string;
  name: string;
  sku: string;
  quantity: number;
  unit: string;
  costPerUnit: number;
  supplier: string;
  lowStockThreshold?: number;
  updatedAt: string;
  legacyData?: Record<string, unknown>;
}

export interface StockMovement {
  id: string;
  itemId: string;
  itemName: string;
  type: 'add' | 'deduct' | 'adjust';
  quantity: number;
  before: number;
  after: number;
  note: string;
  createdAt: string;
}

export interface CartLine {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  variantName?: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  note?: string;
}

export interface PaymentRecord {
  id: string;
  method: string;
  amount: number;
  status: 'paid' | 'refunded';
  createdAt: string;
}

export interface Transaction {
  id: string;
  orderType: OrderType;
  items: CartLine[];
  subtotal: number;
  discountAmount: number;
  discountPercent: number;
  taxRate: number;
  taxAmount: number;
  deliveryFee: number;
  total: number;
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  deliveryAddress?: string;
  paymentMethod: string;
  payments: PaymentRecord[];
  paymentStatus: PaymentStatus;
  amountPaid: number;
  status: SaleStatus;
  orderStatus: OrderStatus;
  notes: string;
  deliveryPerson?: string;
  deliveryNotes?: string;
  createdAt: string;
  updatedAt?: string;
  imported?: boolean;
  legacyData?: Record<string, unknown>;
}

export interface BusinessSettings {
  businessName: string;
  phone: string;
  email: string;
  address: string;
  logoDataUrl?: string;
  theme: Theme;
  primaryColor: string;
  secondaryColor: string;
  taxRate: number;
  defaultOrderType: OrderType;
  defaultPaymentMethod: string;
  lowStockThreshold: number;
  units: string[];
  paymentMethods: string[];
  receiptWidth: '58mm' | '80mm';
  receiptShowLogo: boolean;
  receiptFooter: string;
  deliveryCharge: number;
  bannerImages: string[];
  setupComplete: boolean;
}

export interface AppDatabase {
  schemaVersion: number;
  appVersion: string;
  updatedAt: string;
  users: User[];
  categories: Category[];
  products: Product[];
  customers: Customer[];
  inventory: InventoryItem[];
  stockMovements: StockMovement[];
  transactions: Transaction[];
  settings: BusinessSettings;
}

export type PageId = Permission;
