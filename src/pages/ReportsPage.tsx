import { useMemo, useState } from 'react';
import type { AppDatabase } from '../types';
import { completedSales, dayKey, money } from '../lib/calculations';
import { downloadFile } from '../lib/download';
import { toCsv } from '../lib/csv';
import { hasPermission } from '../lib/permissions';
import Icon from '../components/Icon';
import { EmptyState, PageTitle } from './shared';
import type { ModuleProps } from './pageTypes';

type ReportKind = 'daily' | 'seven' | 'range' | 'product' | 'category' | 'customer' | 'payment' | 'inventory' | 'delivery';
type ReportRow = { name: string; count: number; quantity?: number; revenue: number; average?: number; extra?: string };
const reportLabels: Record<ReportKind, string> = { daily: 'Daily sales', seven: 'Seven-day sales', range: 'Date-range sales', product: 'Product sales', category: 'Category sales', customer: 'Customer sales', payment: 'Payment methods', inventory: 'Inventory', delivery: 'Deliveries' };
function buildRows(db: AppDatabase, kind: ReportKind, start: string, end: string): ReportRow[] {
  const sales = completedSales(db.transactions).filter((sale) => (!start || dayKey(new Date(sale.createdAt)) >= start) && (!end || dayKey(new Date(sale.createdAt)) <= end));
  if (kind === 'inventory') return db.inventory.map((item) => ({ name: item.name, count: 1, quantity: item.quantity, revenue: item.quantity * item.costPerUnit, extra: `${item.unit} · ${item.supplier || 'No supplier'}` })).sort((a, b) => a.name.localeCompare(b.name));
  if (kind === 'delivery') return db.transactions.filter((sale) => sale.orderType === 'delivery' && (!start || dayKey(new Date(sale.createdAt)) >= start) && (!end || dayKey(new Date(sale.createdAt)) <= end)).reduce((rows, sale) => { const key = sale.orderStatus; const found = rows.find((row) => row.name === key); if (found) { found.count++; found.revenue += sale.total; } else rows.push({ name: key, count: 1, revenue: sale.total, extra: money(sale.deliveryFee) }); return rows; }, [] as ReportRow[]).sort((a, b) => b.count - a.count);
  if (kind === 'product' || kind === 'category') {
    const map = new Map<string, ReportRow>();
    sales.forEach((sale) => sale.items.forEach((line) => {
      const product = db.products.find((p) => p.id === line.productId); const category = db.categories.find((c) => c.id === product?.categoryId);
      const name = kind === 'product' ? `${line.productName}${line.variantName ? ` · ${line.variantName}` : ''}` : category?.name || 'Uncategorized';
      const row = map.get(name) || { name, count: 0, quantity: 0, revenue: 0 };
      row.count += 1; row.quantity = (row.quantity || 0) + line.quantity; row.revenue += line.quantity * line.unitPrice; map.set(name, row);
    }));
    return [...map.values()].sort((a, b) => b.revenue - a.revenue);
  }
  const group = new Map<string, ReportRow>();
  sales.forEach((sale) => {
    let key = '';
    if (kind === 'daily' || kind === 'seven' || kind === 'range') key = dayKey(new Date(sale.createdAt));
    if (kind === 'customer') key = sale.customerName || 'Guest';
    if (kind === 'payment') key = sale.paymentMethod || 'Unknown';
    const row = group.get(key) || { name: key, count: 0, revenue: 0 };
    row.count++; row.revenue += sale.total; group.set(key, row);
  });
  return [...group.values()].map((row) => ({ ...row, average: row.count ? row.revenue / row.count : 0 })).sort((a, b) => kind === 'daily' || kind === 'seven' || kind === 'range' ? a.name.localeCompare(b.name) : b.revenue - a.revenue);
}
export default function ReportsPage({ db, user }: ModuleProps) {
  const [kind, setKind] = useState<ReportKind>('seven'); const [start, setStart] = useState(''); const [end, setEnd] = useState('');
  const defaultStart = () => { const date = new Date(); date.setDate(date.getDate() - 6); return dayKey(date); };
  const rows = useMemo(() => {
    if (kind === 'seven' && !start && !end) return buildRows(db, kind, defaultStart(), dayKey(new Date()));
    return buildRows(db, kind, start, end);
  }, [db, kind, start, end]);
  const totalRevenue = rows.reduce((sum, row) => sum + row.revenue, 0);
  const totalCount = rows.reduce((sum, row) => sum + row.count, 0);
  const exportReport = () => downloadFile(`restropos-${kind}-report-${dayKey(new Date())}.csv`, toCsv(rows.map((row) => ({ name: row.name, transactionsOrLines: row.count, quantity: row.quantity ?? '', revenueOrStockValue: row.revenue, average: row.average ?? '', details: row.extra || '' }))), 'text/csv;charset=utf-8');
  return <div className="page-content"><PageTitle title="Reports" subtitle="Operational reports generated from this workspace's saved records." action={hasPermission(user, 'export') ? <button className="button button-soft" onClick={exportReport}><Icon name="download" size={16}/> Export report</button> : undefined}/>
    <div className="report-filter-bar"><div className="report-type-grid">{Object.entries(reportLabels).map(([key, label]) => <button key={key} className={`report-type-card ${kind === key ? 'selected' : ''}`} onClick={() => { setKind(key as ReportKind); setStart(''); setEnd(''); }}><Icon name={key === 'inventory' ? 'box' : key === 'delivery' ? 'truck' : key === 'payment' ? 'credit-card' : 'chart'} size={17}/><span>{label}</span></button>)}</div>{['daily', 'seven', 'range'].includes(kind) && <div className="date-range-inputs"><label>From<input className="text-input" type="date" value={start || (kind === 'seven' ? defaultStart() : '')} onChange={(e) => setStart(e.target.value)}/></label><label>To<input className="text-input" type="date" value={end || (kind === 'seven' ? dayKey(new Date()) : '')} onChange={(e) => setEnd(e.target.value)}/></label></div>}</div>
    <div className="report-summary-row"><div><small>{reportLabels[kind]}</small><strong>{rows.length} groups</strong></div><div><small>{kind === 'inventory' ? 'Recorded stock value' : 'Revenue / value'}</small><strong>{money(totalRevenue)}</strong></div><div><small>{kind === 'inventory' ? 'Inventory items' : 'Transactions / sold lines'}</small><strong>{totalCount}</strong></div></div>
    <section className="panel module-panel"><div className="panel-header"><div><h2>{reportLabels[kind]}</h2><p>Based on saved local data · no sample records</p></div></div>{rows.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>{kind === 'daily' || kind === 'seven' || kind === 'range' ? 'Date' : 'Group'}</th><th>{kind === 'inventory' ? 'Items' : kind === 'product' || kind === 'category' ? 'Lines' : 'Transactions'}</th>{['product', 'category', 'inventory'].includes(kind) && <th>Quantity</th>}<th>{kind === 'inventory' ? 'Stock value' : 'Revenue'}</th>{!['product', 'category', 'inventory', 'delivery'].includes(kind) && <th>Average</th>}<th>Details</th></tr></thead><tbody>{rows.map((row) => <tr key={row.name}><td><strong>{row.name}</strong></td><td>{row.count}</td>{['product', 'category', 'inventory'].includes(kind) && <td>{row.quantity ?? '—'}</td>}<td><strong>{money(row.revenue)}</strong></td>{!['product', 'category', 'inventory', 'delivery'].includes(kind) && <td>{money(row.average || 0)}</td>}<td>{row.extra || '—'}</td></tr>)}</tbody></table></div> : <EmptyState icon="file-chart" title="No report data for this selection" body="Reports will populate as real orders and stock movements are recorded."/>}</section>
    <div className="report-note"><Icon name="info" size={16}/>Inventory report shows manually tracked stock value. Ingredient stock is not automatically deducted at checkout.</div>
  </div>;
}
