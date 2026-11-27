import { useMemo, useState } from 'react';
import type { AppDatabase, Category, Customer, InventoryItem, Product, Transaction } from '../types';
import { APP_VERSION } from '../types';
import { makeId } from '../lib/ids';
import { parseCsv } from '../lib/csv';
import { isValidDate } from '../lib/calculations';
import Icon from './Icon';
import Modal from './Modal';

type Kind = 'sales' | 'products' | 'categories' | 'customers' | 'inventory';
type FieldDef = { key: string; label: string; aliases: string[]; required?: boolean; numeric?: boolean };
const fields: Record<Kind, FieldDef[]> = {
  sales: [
    { key: 'id', label: 'Transaction ID', aliases: ['id', 'transactionid', 'transaction_id', 'saleid', 'receiptno', 'ordernumber'] },
    { key: 'date', label: 'Date and time', aliases: ['date', 'datetime', 'createdat', 'timestamp', 'saledate', 'orderdate'], required: true },
    { key: 'total', label: 'Grand total', aliases: ['total', 'grandtotal', 'amount', 'totalamount', 'saleamount', 'ordertotal'], required: true, numeric: true },
    { key: 'subtotal', label: 'Subtotal', aliases: ['subtotal', 'sub_total'], numeric: true },
    { key: 'discount', label: 'Discount', aliases: ['discount', 'discountamount', 'discount_amount'], numeric: true },
    { key: 'tax', label: 'Tax amount', aliases: ['tax', 'taxamount', 'tax_amount'], numeric: true },
    { key: 'taxRate', label: 'Tax rate', aliases: ['taxrate', 'taxpercent', 'tax_rate'], numeric: true },
    { key: 'customerName', label: 'Customer', aliases: ['customer', 'customername', 'customer_name', 'name'] },
    { key: 'customerId', label: 'Customer ID', aliases: ['customerid', 'customer_id'] },
    { key: 'customerPhone', label: 'Phone', aliases: ['phone', 'customerphone', 'customer_phone'] },
    { key: 'paymentMethod', label: 'Payment method', aliases: ['payment', 'paymentmethod', 'payment_method', 'tender'] },
    { key: 'paymentStatus', label: 'Payment status', aliases: ['paymentstatus', 'payment_status'] },
    { key: 'amountPaid', label: 'Amount paid', aliases: ['amountpaid', 'paidamount', 'amount_paid'], numeric: true },
    { key: 'status', label: 'Sale status', aliases: ['status', 'salestatus', 'orderstatus'] },
    { key: 'orderType', label: 'Order type', aliases: ['ordertype', 'order_type', 'type'] },
    { key: 'items', label: 'Line items (JSON)', aliases: ['items', 'lineitems', 'products', 'cart'] },
    { key: 'notes', label: 'Notes', aliases: ['notes', 'note', 'comments'] },
  ],
  products: [
    { key: 'name', label: 'Product name', aliases: ['name', 'product', 'productname', 'product_name', 'item'], required: true },
    { key: 'sku', label: 'SKU', aliases: ['sku', 'productsku', 'code', 'itemcode'] },
    { key: 'price', label: 'Selling price', aliases: ['price', 'sellingprice', 'selling_price', 'unitprice', 'rate'], required: true, numeric: true },
    { key: 'cost', label: 'Cost price', aliases: ['cost', 'costprice', 'cost_price'], numeric: true },
    { key: 'category', label: 'Category', aliases: ['category', 'categoryname', 'category_name'] },
    { key: 'description', label: 'Description', aliases: ['description', 'details'] },
    { key: 'barcode', label: 'Barcode', aliases: ['barcode', 'upc', 'ean'] },
    { key: 'available', label: 'Available', aliases: ['available', 'active', 'enabled', 'status'] },
    { key: 'variants', label: 'Variants (JSON)', aliases: ['variants', 'options', 'sizes'] },
  ],
  categories: [
    { key: 'name', label: 'Category name', aliases: ['name', 'category', 'categoryname', 'category_name'], required: true },
    { key: 'parent', label: 'Parent category', aliases: ['parent', 'parentcategory', 'parent_category', 'parentname'] },
    { key: 'enabled', label: 'Enabled', aliases: ['enabled', 'active', 'status'] },
  ],
  customers: [
    { key: 'name', label: 'Full name', aliases: ['name', 'fullname', 'full_name', 'customer', 'customername'], required: true },
    { key: 'phone', label: 'Phone', aliases: ['phone', 'phonenumber', 'mobile', 'telephone'] },
    { key: 'email', label: 'Email', aliases: ['email', 'emailaddress'] },
    { key: 'address', label: 'Address', aliases: ['address', 'deliveryaddress', 'street'] },
    { key: 'notes', label: 'Notes', aliases: ['notes', 'note', 'comments'] },
  ],
  inventory: [
    { key: 'name', label: 'Item name', aliases: ['name', 'item', 'ingredient', 'productname'], required: true },
    { key: 'sku', label: 'SKU', aliases: ['sku', 'code', 'itemcode'] },
    { key: 'quantity', label: 'Quantity', aliases: ['quantity', 'qty', 'stock', 'onhand', 'on_hand'], required: true, numeric: true },
    { key: 'unit', label: 'Unit', aliases: ['unit', 'uom', 'measurement'] },
    { key: 'cost', label: 'Cost per unit', aliases: ['cost', 'costperunit', 'unitcost', 'price'], numeric: true },
    { key: 'supplier', label: 'Supplier', aliases: ['supplier', 'vendor'] },
  ],
};
const plural: Record<Kind, string[]> = { sales: ['sales', 'transactions', 'orders'], products: ['products', 'menuitems', 'items'], categories: ['categories'], customers: ['customers', 'clients'], inventory: ['inventory', 'stock', 'ingredients'] };
const norm = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
const asNumber = (value: unknown) => { if (typeof value === 'number') return value; const parsed = Number(String(value ?? '').replace(/[, $₨]/g, '')); return Number.isFinite(parsed) ? parsed : NaN; };
const bool = (value: unknown, fallback = true) => { const v = String(value ?? '').trim().toLowerCase(); if (!v) return fallback; return ['true', '1', 'yes', 'active', 'available', 'enabled'].includes(v); };
function findRows(parsed: unknown, kind: Kind): Record<string, unknown>[] {
  if (Array.isArray(parsed)) return parsed.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x));
  if (!parsed || typeof parsed !== 'object') return [];
  const root = parsed as Record<string, unknown>;
  const names = plural[kind];
  const direct = [root, (root.data && typeof root.data === 'object' ? root.data as Record<string, unknown> : {}), (root.payload && typeof root.payload === 'object' ? root.payload as Record<string, unknown> : {})];
  for (const container of direct) for (const key of names) { const found = container[key]; if (Array.isArray(found)) return found.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)); }
  const candidates: { score: number; rows: Record<string, unknown>[] }[] = [];
  const visit = (value: unknown, path: string) => {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) {
      const rows = value.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x));
      if (rows.length) candidates.push({ score: names.some((name) => path.toLowerCase().includes(name)) ? 2 : 0, rows });
    } else Object.entries(value as Record<string, unknown>).forEach(([key, child]) => visit(child, `${path}.${key}`));
  };
  visit(root, ''); candidates.sort((a, b) => b.score - a.score); return candidates[0]?.rows || [];
}
function parseMaybeJson(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  try { return JSON.parse(value); } catch { return value; }
}
function selectItems(value: unknown): Transaction['items'] {
  const parsed = parseMaybeJson(value);
  if (!Array.isArray(parsed)) return [];
  return parsed.map((raw) => {
    const item = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
    const quantity = Math.max(0, asNumber(item.quantity ?? item.qty ?? 1) || 0);
    const unitPrice = Math.max(0, asNumber(item.unitPrice ?? item.price ?? item.amount ?? 0) || 0);
    const name = String(item.productName ?? item.name ?? item.title ?? 'Imported item');
    return { id: makeId('line'), productId: String(item.productId ?? item.id ?? ''), productName: name, sku: String(item.sku ?? ''), variantName: String(item.variantName ?? item.variant ?? '') || undefined, quantity, unitPrice, unitCost: Math.max(0, asNumber(item.unitCost ?? item.cost ?? 0) || 0), note: String(item.note ?? '') };
  });
}

export default function ImportWizard({ db, onClose, onImport }: { db: AppDatabase; onClose: () => void; onImport: (kind: Kind, records: unknown[]) => boolean | void }) {
  const [kind, setKind] = useState<Kind>('sales'); const [records, setRecords] = useState<Record<string, unknown>[]>([]); const [columns, setColumns] = useState<string[]>([]); const [map, setMap] = useState<Record<string, string>>({}); const [fileName, setFileName] = useState(''); const [error, setError] = useState(''); const [summary, setSummary] = useState<{ total: number; imported: number; duplicates: number; invalid: number; review: number; saved: boolean } | null>(null);
  const analyze = useMemo(() => {
    const configured = fields[kind];
    const existingKeys = new Set<string>();
    if (kind === 'sales') db.transactions.forEach((item) => existingKeys.add(item.id.toLowerCase()));
    if (kind === 'products') db.products.forEach((item) => { if (item.sku) existingKeys.add(item.sku.toLowerCase()); });
    if (kind === 'categories') db.categories.forEach((item) => existingKeys.add(item.name.toLowerCase()));
    if (kind === 'customers') db.customers.forEach((item) => { if (item.phone) existingKeys.add(`p:${item.phone.toLowerCase()}`); if (item.email) existingKeys.add(`e:${item.email.toLowerCase()}`); });
    if (kind === 'inventory') db.inventory.forEach((item) => { if (item.sku) existingKeys.add(item.sku.toLowerCase()); });
    const seen = new Set<string>();
    return records.map((raw, index) => {
      const mapped: Record<string, unknown> = {};
      configured.forEach((field) => { const source = map[field.key]; if (source) mapped[field.key] = raw[source]; });
      const errors: string[] = []; const warnings: string[] = [];
      configured.filter((f) => f.required).forEach((field) => { if (mapped[field.key] === undefined || String(mapped[field.key]).trim() === '') errors.push(`Missing ${field.label.toLowerCase()}`); });
      if (kind === 'sales') {
        if (mapped.date !== undefined && !isValidDate(String(mapped.date))) errors.push('Invalid date');
        if (mapped.total !== undefined && (!Number.isFinite(asNumber(mapped.total)) || asNumber(mapped.total) < 0)) errors.push('Invalid amount');
        if (!mapped.id) warnings.push('Transaction ID will be generated');
        if (!mapped.items) warnings.push('Item details not included');
        if (!mapped.paymentStatus) warnings.push('Payment status needs review');
        if (!mapped.status) warnings.push('Sale status needs review');
        if (!mapped.paymentMethod) warnings.push('Payment method needs review');
        if (mapped.items !== undefined && Array.isArray(parseMaybeJson(mapped.items)) && selectItems(mapped.items).length === 0 && (parseMaybeJson(mapped.items) as unknown[]).length > 0) warnings.push('Line item details need review');
      }
      if (kind === 'products' || kind === 'inventory') {
        const number = kind === 'products' ? mapped.price : mapped.quantity;
        if (number !== undefined && (!Number.isFinite(asNumber(number)) || asNumber(number) < 0)) errors.push(kind === 'products' ? 'Invalid price' : 'Invalid quantity');
        if (kind === 'products' && mapped.category && !db.categories.some((c) => c.name.toLowerCase() === String(mapped.category).toLowerCase())) warnings.push('Category not found');
      }
      const dupeKey = kind === 'sales' ? String(mapped.id || '').toLowerCase()
        : kind === 'products' ? String(mapped.sku || mapped.name).toLowerCase()
          : kind === 'categories' ? String(mapped.name).toLowerCase()
            : kind === 'customers' ? mapped.phone ? `p:${String(mapped.phone).toLowerCase()}` : mapped.email ? `e:${String(mapped.email).toLowerCase()}` : String(mapped.name).toLowerCase()
              : String(mapped.sku || mapped.name).toLowerCase();
      const duplicate = existingKeys.has(dupeKey) || seen.has(dupeKey);
      if (dupeKey) seen.add(dupeKey);
      return { index, raw, mapped, errors, warnings, duplicate, valid: errors.length === 0 && !duplicate };
    });
  }, [records, map, kind, db]);
  const startAnalyze = async (file?: File) => {
    if (!file) return; setError(''); setSummary(null); setFileName(file.name);
    if (file.size > 20 * 1024 * 1024) return setError('Files must be smaller than 20 MB. Split large exports into smaller files.');
    try {
      const text = await file.text();
      const parsed = file.name.toLowerCase().endsWith('.csv') ? parseCsv(text) : JSON.parse(text);
      const rows = findRows(parsed, kind);
      if (!rows.length) throw new Error(`No ${kind} records were found in this file.`);
      const sourceColumns = Array.from(new Set(rows.slice(0, 50).flatMap((row) => Object.keys(row))));
      if (!sourceColumns.length) throw new Error('No field names were found.');
      setRecords(rows); setColumns(sourceColumns);
      const suggested: Record<string, string> = {};
      fields[kind].forEach((field) => { const match = sourceColumns.find((column) => field.aliases.includes(norm(column)) || norm(column) === norm(field.key)); if (match) suggested[field.key] = match; });
      setMap(suggested);
    } catch (reason) { setRecords([]); setColumns([]); setError(reason instanceof Error ? reason.message : 'The file could not be read.'); }
  };
  const applyImport = () => {
    const valid = analyze.filter((row) => row.valid);
    const summaryBase = { total: analyze.length, imported: 0, duplicates: analyze.filter((row) => row.duplicate).length, invalid: analyze.filter((row) => row.errors.length).length, review: 0, saved: false };
    if (!valid.length) { setSummary(summaryBase); setError(''); return; }
    const now = new Date().toISOString(); const build: unknown[] = [];
    for (const row of valid) {
      const v = row.mapped; const raw = row.raw;
      if (kind === 'sales') {
        const total = asNumber(v.total); const items = selectItems(v.items); const date = new Date(String(v.date)).toISOString();
        const originalStatus = String(v.status || '').toLowerCase(); const status = originalStatus.includes('refund') ? 'refunded' : originalStatus.includes('cancel') ? 'cancelled' : 'completed';
        const paymentStatusRaw = String(v.paymentStatus || '').toLowerCase();
        const amountPaid = v.amountPaid === undefined ? (paymentStatusRaw.includes('paid') && !paymentStatusRaw.includes('unpaid') ? total : 0) : Math.max(0, asNumber(v.amountPaid) || 0);
        const paymentStatus = paymentStatusRaw.includes('refund') ? 'refunded' : paymentStatusRaw.includes('partial') ? 'partial' : paymentStatusRaw.includes('unpaid') ? 'unpaid' : paymentStatusRaw.includes('paid') ? 'paid' : amountPaid >= total && total > 0 ? 'paid' : amountPaid > 0 ? 'partial' : 'unpaid';
        const customer = v.customerId ? db.customers.find((c) => c.id === String(v.customerId)) : db.customers.find((c) => c.fullName.toLowerCase() === String(v.customerName || '').toLowerCase());
        const validOrderType = ['dine-in', 'takeaway', 'delivery'].includes(String(v.orderType).toLowerCase()) ? String(v.orderType).toLowerCase() as Transaction['orderType'] : 'dine-in';
        const tx: Transaction = { id: String(v.id || `IM-${Date.now().toString(36)}-${indexSuffix(row.index)}`), orderType: validOrderType, items, subtotal: v.subtotal === undefined ? total : Math.max(0, asNumber(v.subtotal) || 0), discountAmount: Math.max(0, asNumber(v.discount) || 0), discountPercent: 0, taxRate: Math.max(0, asNumber(v.taxRate) || 0), taxAmount: Math.max(0, asNumber(v.tax) || 0), deliveryFee: 0, total, customerId: customer?.id, customerName: String(v.customerName || customer?.fullName || 'Imported customer'), customerPhone: String(v.customerPhone || customer?.phone || ''), paymentMethod: String(v.paymentMethod || 'Unknown'), payments: amountPaid > 0 ? [{ id: makeId('payment'), method: String(v.paymentMethod || 'Unknown'), amount: amountPaid, status: 'paid', createdAt: date }] : [], paymentStatus, amountPaid, status, orderStatus: (status === 'cancelled' ? 'cancelled' : 'delivered'), notes: String(v.notes || ''), createdAt: date, updatedAt: now, imported: true, legacyData: { ...raw, _restroposImportReview: row.warnings } };
        build.push(tx);
      } else if (kind === 'products') {
        const category = db.categories.find((c) => c.name.toLowerCase() === String(v.category || '').toLowerCase());
        let variants: Product['variants'] = [];
        const candidate = parseMaybeJson(v.variants);
        if (Array.isArray(candidate)) variants = candidate.map((variant, i) => { const item = variant && typeof variant === 'object' ? variant as Record<string, unknown> : {}; return { id: makeId('var'), name: String(item.name ?? item.size ?? `Option ${i + 1}`), sku: String(item.sku ?? ''), sellingPrice: Math.max(0, asNumber(item.sellingPrice ?? item.price ?? 0) || 0), costPrice: Math.max(0, asNumber(item.costPrice ?? item.cost ?? 0) || 0), available: bool(item.available, true) }; });
        const product: Product = { id: makeId('product'), name: String(v.name), sku: String(v.sku || ''), barcode: String(v.barcode || ''), description: String(v.description || ''), categoryId: category?.id || '', sellingPrice: Math.max(0, asNumber(v.price) || 0), costPrice: Math.max(0, asNumber(v.cost) || 0), variants, available: bool(v.available, true), active: true, createdAt: now, updatedAt: now, legacyData: raw };
        build.push(product);
      } else if (kind === 'categories') {
        const priorImported = build.filter((entry): entry is Category => !!entry && typeof entry === 'object' && 'parentId' in (entry as object));
        const parent = [...db.categories, ...priorImported].find((c) => c.name.toLowerCase() === String(v.parent || '').toLowerCase());
        const category: Category = { id: makeId('category'), name: String(v.name).trim(), parentId: parent?.id || null, enabled: bool(v.enabled, true), sortOrder: Date.now() + row.index, createdAt: now, legacyData: raw };
        build.push(category);
      } else if (kind === 'customers') {
        const customer: Customer = { id: makeId('customer'), fullName: String(v.name).trim(), phone: String(v.phone || ''), email: String(v.email || ''), address: String(v.address || ''), notes: String(v.notes || ''), createdAt: now, legacyData: raw };
        build.push(customer);
      } else {
        const item: InventoryItem = { id: makeId('stock'), name: String(v.name).trim(), sku: String(v.sku || ''), quantity: Math.max(0, asNumber(v.quantity) || 0), unit: String(v.unit || 'pcs'), costPerUnit: Math.max(0, asNumber(v.cost) || 0), supplier: String(v.supplier || ''), updatedAt: now, legacyData: raw };
        build.push(item);
      }
    }
    const saved = onImport(kind, build);
    if (saved === false) { setError('Import could not be saved. Existing data was preserved. Export a backup or free browser storage, then try again.'); return; }
    setSummary({ total: analyze.length, imported: valid.length, duplicates: analyze.filter((row) => row.duplicate).length, invalid: analyze.filter((row) => row.errors.length).length, review: analyze.filter((row) => row.valid && row.warnings.length).length, saved: true });
  };
  const ready = records.length > 0;
  return <Modal title="Import data" onClose={onClose} wide className="import-modal">
    <div className="import-stepper"><div className="active"><span>1</span> Select file</div><div className={ready ? 'active' : ''}><span>2</span> Map fields</div><div className={summary ? 'active' : ''}><span>3</span> Import</div></div>
    {summary ? <div className="import-result"><span className="success-check"><Icon name="check" size={26}/></span><h3>{summary.saved ? 'Import complete' : 'Import review complete'}</h3><p>{summary.saved ? `${fileName} has been reviewed. Existing records were preserved.` : `${fileName} contained no valid, non-duplicate records. Existing data was not changed.`}</p><div className="import-summary-grid"><div><strong>{summary.total}</strong><small>Records detected</small></div><div><strong>{summary.imported}</strong><small>Imported</small></div><div><strong>{summary.duplicates}</strong><small>Skipped duplicates</small></div><div><strong>{summary.invalid}</strong><small>Invalid records</small></div><div><strong>{summary.review}</strong><small>Imported with review flags</small></div></div><p className="muted small">{summary.saved ? 'Source rows are retained in each imported record where available. Imported sales totals are not recalculated.' : 'Use the field mapping and validation preview to correct the file, then try again.'}</p><button className="button button-primary" onClick={onClose}>Done</button></div> : <>
      <div className="import-type-row"><label className="field-label">Data type<select className="select-input" value={kind} onChange={(e) => { setKind(e.target.value as Kind); setRecords([]); setMap({}); setSummary(null); setError(''); }}><option value="sales">Sales</option><option value="products">Products</option><option value="categories">Categories</option><option value="customers">Customers</option><option value="inventory">Inventory</option></select></label><label className="button button-soft import-file-label"><Icon name="upload" size={17}/> {fileName || 'Choose JSON or CSV file'}<input type="file" accept=".json,.csv,application/json,text/csv" hidden onChange={(e) => void startAnalyze(e.target.files?.[0])}/></label></div>
      {error && <div className="form-error import-error">{error}</div>}
      {ready && <><div className="import-detected-row"><div><strong>{records.length} records detected</strong><small>Source: {fileName}</small></div><span className="import-detected-pill"><Icon name="check" size={14}/> File readable</span></div><div className="import-map-grid">{fields[kind].map((field) => <label className="field-label" key={field.key}>{field.label}{field.required && <span className="required-mark"> *</span>}<select className="select-input" value={map[field.key] || ''} onChange={(e) => setMap({ ...map, [field.key]: e.target.value })}><option value="">Not mapped</option>{columns.map((column) => <option value={column} key={column}>{column}</option>)}</select></label>)}</div><div className="import-preview-head"><h3>Preview</h3><span>{analyze.filter((r) => r.valid).length} ready · {analyze.filter((r) => r.duplicate).length} duplicates · {analyze.filter((r) => r.errors.length).length} invalid</span></div><div className="table-scroll import-preview"><table className="data-table"><thead><tr><th>Row</th>{fields[kind].filter((field) => map[field.key]).slice(0, 5).map((field) => <th key={field.key}>{field.label}</th>)}<th>Validation</th></tr></thead><tbody>{analyze.slice(0, 20).map((row) => <tr key={row.index}><td>{row.index + 1}</td>{fields[kind].filter((field) => map[field.key]).slice(0, 5).map((field) => <td key={field.key}>{String(row.mapped[field.key] ?? '—').slice(0, 80)}</td>)}<td>{row.duplicate ? <span className="validation-bad">Duplicate</span> : row.errors.length ? <span className="validation-bad">{row.errors.join(', ')}</span> : row.warnings.length ? <span className="validation-warning">Review · {row.warnings.join(', ')}</span> : <span className="validation-ok">Ready</span>}</td></tr>)}</tbody></table>{analyze.length > 20 && <div className="small-empty">Showing first 20 of {analyze.length} records.</div>}</div><div className="import-safety-note"><Icon name="shield" size={16}/><span>Import adds valid records only. Duplicate and invalid rows are skipped and counted; existing data is not overwritten.</span></div></>}
      <div className="modal-actions"><button type="button" className="button button-quiet" onClick={onClose}>Cancel</button><button type="button" className="button button-primary" disabled={!ready} onClick={applyImport}>{analyze.some((r) => r.valid) ? `Import ${analyze.filter((r) => r.valid).length} records` : 'Review import summary'}</button></div>
    </>}
  </Modal>;
}
function indexSuffix(index: number) { return `${index + 1}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`; }
