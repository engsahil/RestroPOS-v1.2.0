import { useEffect, useState } from 'react';
import type { ModuleProps } from './pageTypes';
import { dashboardMetrics, getLastSevenDays, money, dateTime, compactMoney } from '../lib/calculations';
import { NAV_ITEMS } from '../lib/constants';
import Icon from '../components/Icon';
import { Avatar, EmptyState, MetricCard, PageTitle, StatusPill } from './shared';

const bannerMessages = [
  ['Good Food', 'Good Mood', 'A great dining experience starts here.'],
  ['Fresh from', 'our kitchen', 'Serve every order with care.'],
  ['Special', 'moments', 'Make today a little more delicious.'],
];

export default function DashboardPage({ db, user, navigate }: ModuleProps) {
  const [slide, setSlide] = useState(0);
  const metrics = dashboardMetrics(db);
  const week = getLastSevenDays(db);
  const bannerSrc = db.settings.bannerImages[slide % Math.max(db.settings.bannerImages.length, 1)] || '/assets/restaurant-hero.jpg';
  useEffect(() => { const timer = window.setInterval(() => setSlide((value) => (value + 1) % 3), 7000); return () => window.clearInterval(timer); }, []);
  const maxSales = Math.max(1, ...week.days.map((day) => day.sales));
  const points = week.days.map((day, index) => `${32 + index * 92},${125 - (day.sales / maxSales) * 90}`).join(' ');
  const recent = [...db.transactions].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6);
  const quick = [
    { label: 'New sale', icon: 'cart', page: 'pos' as const },
    { label: 'Add product', icon: 'plus', page: 'menu' as const },
    { label: 'Add customer', icon: 'user', page: 'customers' as const },
    { label: 'View sales', icon: 'chart', page: 'sales' as const },
    { label: 'Add inventory', icon: 'box', page: 'inventory' as const },
  ];
  return <div className="page-content dashboard-page">
    <PageTitle title={`Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}, ${user.fullName.split(' ')[0]}`} />
    <section className="metric-grid">
      <MetricCard label="Today's Sales" value={money(metrics.totalSales)} icon="chart" accent="orange" hint="Based on completed sales"/>
      <MetricCard label="Today's Orders" value={String(metrics.totalOrders)} icon="clipboard" accent="blue" hint="Orders placed today"/>
      <MetricCard label="Total Customers" value={String(metrics.totalCustomers)} icon="users" accent="green" hint="Saved customer profiles"/>
      <MetricCard label="Pending Deliveries" value={String(metrics.pendingDeliveries)} icon="truck" accent="purple" hint="Not yet delivered"/>
    </section>
    <section className="promo-banner" style={{ backgroundImage: `linear-gradient(90deg, rgba(10,10,12,.9), rgba(10,10,12,.14)), url("${bannerSrc}")` }}>
      <div className="promo-copy"><h2>{bannerMessages[slide][0]}<br/><span className="promo-highlight">{bannerMessages[slide][1]}</span></h2><p>{bannerMessages[slide][2]}</p><button className="button button-primary button-small" onClick={() => navigate('pos')}>Start a sale <Icon name="arrow" size={15}/></button></div>
      <div className="promo-dots">{bannerMessages.map((_, index) => <button key={index} aria-label={`Banner ${index + 1}`} className={slide === index ? 'active' : ''} onClick={() => setSlide(index)}/>)}</div>
    </section>
    <section className="dashboard-lower-grid">
      <article className="panel sales-chart-panel">
        <div className="panel-header"><div><h2>Seven Days Sales</h2></div><button className="button button-quiet button-small" onClick={() => navigate('sales')}>View report <Icon name="arrow" size={14}/></button></div>
        <div className="chart-summary"><strong>{money(week.totalSales)}</strong><span>{week.totalOrders} orders · average {money(week.totalOrders ? week.totalSales / week.totalOrders : 0)}</span></div>
        <div className="line-chart-wrap">
          <div className="chart-axis-labels"><span>{compactMoney(maxSales)}</span><span>{compactMoney(maxSales * .5)}</span><span>0</span></div>
          <svg className="line-chart" viewBox="0 0 620 150" preserveAspectRatio="none" role="img" aria-label="Sales over the last seven days">
            <defs><linearGradient id="salesFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="var(--primary)" stopOpacity=".2"/><stop offset="1" stopColor="var(--primary)" stopOpacity="0"/></linearGradient></defs>
            <path d={`M${week.days.map((day, index) => `${32 + index * 92},${125 - (day.sales / maxSales) * 90}`).join(' L')} L584,140 L32,140 Z`} fill="url(#salesFill)"/>
            <polyline points={week.days.map((day, index) => `${32 + index * 92},${125 - (day.sales / maxSales) * 90}`).join(' ')} fill="none" stroke="var(--primary)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
            {week.days.map((day, index) => <circle key={day.key} cx={32 + index * 92} cy={125 - (day.sales / maxSales) * 90} r="4" fill="white" stroke="var(--primary)" strokeWidth="3"><title>{day.label}: {money(day.sales)} · {day.orders} orders</title></circle>)}
          </svg>
        </div>
        <div className="chart-day-labels">{week.days.map((day) => <span key={day.key}>{day.label}</span>)}</div>
        <div className="day-comparison-row">{week.days.map((day) => <div key={day.key}><span>{day.label}</span><strong>{money(day.sales)}</strong><small>{day.orders} orders · avg {money(day.average)}</small></div>)}</div>
      </article>
      <article className="panel quick-panel"><div className="panel-header"><div><h2>Quick Actions</h2></div><Icon name="spark" className="subtle-icon"/></div><div className="quick-action-list">{quick.map((item) => <button key={item.label} className="quick-action" onClick={() => navigate(item.page)}><span className="quick-action-icon"><Icon name={item.icon} size={18}/></span><span>{item.label}</span><Icon name="arrow" size={15} className="quick-arrow"/></button>)}</div></article>
    </section>
    <section className="panel recent-panel"><div className="panel-header"><div><h2>Recent Sales</h2></div><button className="button button-quiet button-small" onClick={() => navigate('sales')}>View all <Icon name="arrow" size={14}/></button></div>
      {recent.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Transaction</th><th>Date &amp; time</th><th>Customer</th><th>Payment</th><th>Total</th><th>Status</th></tr></thead><tbody>{recent.map((sale) => <tr key={sale.id}><td><strong className="table-primary">{sale.id}</strong></td><td>{dateTime(sale.createdAt)}</td><td><span className="customer-cell"><Avatar name={sale.customerName || 'Guest'} size="sm"/>{sale.customerName || 'Guest'}</span></td><td>{sale.paymentMethod}</td><td><strong>{money(sale.total)}</strong></td><td><StatusPill value={sale.status}/></td></tr>)}</tbody></table></div> : <EmptyState icon="chart" title="No sales recorded yet" body="Your completed transactions will appear here." action={<button className="button button-soft button-small" onClick={() => navigate('pos')}>Create your first sale</button>}/>}</section>
  </div>;
}
