import { FormEvent, useMemo, useState } from 'react';
import type { CartLine, OrderType, Product, ProductVariant, Transaction } from '../types';
import { makeId, transactionId } from '../lib/ids';
import { money, totalsForCart } from '../lib/calculations';
import { printReceipt } from '../lib/receipt';
import Icon from '../components/Icon';
import Modal from '../components/Modal';
import Logo from '../components/Logo';
import { EmptyState, StatusPill } from './shared';
import type { ModuleProps } from './pageTypes';

const orderTypes: { id: OrderType; label: string; icon: string }[] = [{ id: 'dine-in', label: 'Dine-In', icon: 'grid' }, { id: 'takeaway', label: 'Takeaway', icon: 'shopping-bag' }, { id: 'delivery', label: 'Delivery', icon: 'truck' }];
export default function POSPage({ db, commit, notify }: ModuleProps) {
  const [search, setSearch] = useState(''); const [activeCategory, setActiveCategory] = useState('all');
  const [cart, setCart] = useState<CartLine[]>([]); const [variantProduct, setVariantProduct] = useState<Product | null>(null); const [selectedVariant, setSelectedVariant] = useState('');
  const [orderType, setOrderType] = useState<OrderType>(db.settings.defaultOrderType); const [customerId, setCustomerId] = useState('');
  const [discountPercent, setDiscountPercent] = useState(0); const [deliveryFee, setDeliveryFee] = useState(db.settings.deliveryCharge); const [notes, setNotes] = useState(''); const [address, setAddress] = useState(''); const [phone, setPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState(db.settings.defaultPaymentMethod); const [paymentAmount, setPaymentAmount] = useState(''); const [tenderedAmount, setTenderedAmount] = useState(0); const [error, setError] = useState(''); const [receipt, setReceipt] = useState<Transaction | null>(null);
  const roots = db.categories.filter((cat) => !cat.parentId && cat.enabled).sort((a, b) => a.sortOrder - b.sortOrder);
  const activeRootId = activeCategory === 'all' ? 'all' : db.categories.find((cat) => cat.id === activeCategory)?.parentId || activeCategory;
  const childCategories = db.categories.filter((cat) => cat.parentId === activeRootId && cat.enabled).sort((a, b) => a.sortOrder - b.sortOrder);
  const products = useMemo(() => db.products.filter((product) => {
    if (!product.active || !product.available) return false;
    const matchesText = `${product.name} ${product.sku} ${product.barcode || ''} ${product.description || ''}`.toLowerCase().includes(search.toLowerCase());
    const categoryMatch = activeCategory === 'all' || product.categoryId === activeCategory || (activeCategory === activeRootId && db.categories.some((cat) => cat.id === product.categoryId && cat.parentId === activeRootId));
    return matchesText && categoryMatch;
  }), [db.products, db.categories, search, activeCategory, activeRootId]);
  const selectedCustomer = db.customers.find((customer) => customer.id === customerId);
  const totals = totalsForCart(cart, discountPercent, db.settings.taxRate, orderType === 'delivery' ? deliveryFee : 0);
  const cartCount = cart.reduce((sum, line) => sum + line.quantity, 0);
  const addLine = (product: Product, variant?: ProductVariant) => {
    const lineKey = `${product.id}:${variant?.id || 'default'}`;
    setCart((current) => {
      const existing = current.find((line) => line.id === lineKey);
      if (existing) return current.map((line) => line.id === lineKey ? { ...line, quantity: line.quantity + 1 } : line);
      return [...current, { id: lineKey, productId: product.id, productName: product.name, sku: variant?.sku || product.sku, variantName: variant?.name, quantity: 1, unitPrice: variant?.sellingPrice ?? product.sellingPrice, unitCost: variant?.costPrice ?? product.costPrice }];
    });
    setVariantProduct(null);
  };
  const addProduct = (product: Product) => {
    if (product.variants.length > 1) { setVariantProduct(product); setSelectedVariant(product.variants.find((v) => v.available)?.id || ''); return; }
    addLine(product, product.variants.length === 1 ? product.variants[0] : undefined);
  };
  const updateQuantity = (id: string, amount: number) => setCart((current) => amount <= 0 ? current.filter((line) => line.id !== id) : current.map((line) => line.id === id ? { ...line, quantity: amount } : line));
  const updateNote = (id: string, note: string) => setCart((current) => current.map((line) => line.id === id ? { ...line, note } : line));
  const finalize = (event: FormEvent) => {
    event.preventDefault(); setError('');
    if (!cart.length) return setError('Add at least one item to the order.');
    if (orderType === 'delivery' && !address.trim()) return setError('Enter a delivery address.');
    const received = paymentAmount.trim() === '' ? totals.total : Number(paymentAmount);
    if (!Number.isFinite(received) || received < 0) return setError('Enter a valid amount received.');
    if (received > totals.total + .01 && paymentMethod !== 'Cash') return setError('Payment cannot exceed the total for this payment method.');
    const amountPaid = Math.min(received, totals.total);
    const createdAt = new Date().toISOString();
    const customerName = selectedCustomer?.fullName || 'Guest';
    const transaction: Transaction = {
      id: transactionId(), orderType, items: cart.map((line) => ({ ...line })), subtotal: totals.subtotal, discountAmount: totals.discountAmount, discountPercent,
      taxRate: db.settings.taxRate, taxAmount: totals.taxAmount, deliveryFee: totals.deliveryFee, total: totals.total,
      customerId: selectedCustomer?.id, customerName, customerPhone: selectedCustomer?.phone || phone || undefined, deliveryAddress: orderType === 'delivery' ? address.trim() : undefined,
      paymentMethod, payments: amountPaid > 0 ? [{ id: makeId('payment'), method: paymentMethod, amount: amountPaid, status: 'paid', createdAt }] : [],
      paymentStatus: amountPaid >= totals.total ? 'paid' : amountPaid > 0 ? 'partial' : 'unpaid', amountPaid, status: 'completed',
      orderStatus: orderType === 'dine-in' ? 'confirmed' : 'pending', notes: notes.trim(), createdAt,
    };
    if (!commit((current) => ({ ...current, transactions: [transaction, ...current.transactions] }))) { setError('Sale could not be saved. Your order remains in the cart; export a backup or free browser storage and try again.'); return; }
    setTenderedAmount(received); setReceipt(transaction); setCart([]); setDiscountPercent(0); setNotes(''); setAddress(''); setPhone(''); setCustomerId(''); setPaymentAmount(''); notify(`Sale completed · ${transaction.id}`, 'success');
  };
  const closeReceipt = () => { setReceipt(null); setTenderedAmount(0); setOrderType(db.settings.defaultOrderType); setPaymentMethod(db.settings.defaultPaymentMethod); };
  return <div className="page-content pos-page">
    <div className="pos-heading"><div className="pos-title-wrap"><div className="pos-title-icon"><Icon name="shopping-bag"/></div><div><h1>Point of Sale</h1><p>Choose items, build the order, and check out.</p></div></div><div className="pos-clock"><Icon name="clock" size={16}/>{new Intl.DateTimeFormat('en-PK', { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date())}</div></div>
    <div className="pos-layout">
      <section className="pos-products"><div className="pos-products-toolbar"><label className="search-field pos-search"><Icon name="search" size={18}/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search menu items or scan barcode"/></label><button className="button button-soft pos-filter-button" onClick={() => setActiveCategory('all')}><Icon name="filter" size={16}/> All menu</button></div>
        <div className="pos-category-row"><button className={`category-chip ${activeCategory === 'all' ? 'active' : ''}`} onClick={() => setActiveCategory('all')}>All items</button>{roots.map((cat) => <button key={cat.id} className={`category-chip ${activeRootId === cat.id ? 'active' : ''}`} onClick={() => setActiveCategory(cat.id)}>{cat.name}</button>)}</div>
        {activeRootId !== 'all' && childCategories.length > 0 && <div className="pos-subcategory-row"><button className={`subcategory-chip ${activeCategory === activeRootId ? 'active' : ''}`} onClick={() => setActiveCategory(activeRootId)}>All {roots.find((c) => c.id === activeRootId)?.name}</button>{childCategories.map((cat) => <button key={cat.id} className={`subcategory-chip ${activeCategory === cat.id ? 'active' : ''}`} onClick={() => setActiveCategory(cat.id)}>{cat.name}</button>)}</div>}
        {products.length ? <div className="pos-product-grid">{products.map((product) => { const category = db.categories.find((cat) => cat.id === product.categoryId); const price = product.variants.length ? Math.min(...product.variants.map((v) => v.sellingPrice)) : product.sellingPrice; const unavailableVariants = product.variants.length && !product.variants.some((v) => v.available); return <button key={product.id} className="pos-product-card" onClick={() => addProduct(product)} disabled={!!unavailableVariants}><div className="pos-product-image">{product.image ? <img src={product.image} alt="" loading="lazy"/> : <span><Icon name="image" size={27}/></span>}{product.variants.length > 1 && <span className="variant-badge">{product.variants.length} options</span>}</div><div className="pos-product-info"><small>{category?.name || 'Menu'}</small><strong>{product.name}</strong><div><b>{product.variants.length ? `From ${money(price)}` : money(price)}</b><span className="add-product-icon"><Icon name="plus" size={15}/></span></div></div></button>; })}</div> : <EmptyState icon="book" title={db.products.length ? 'No available items found' : 'Your menu is empty'} body={db.products.length ? 'Choose another category or add an available product.' : 'Add categories and products in Menu to start taking orders.'} action={!db.products.length ? <button className="button button-primary button-small" onClick={() => window.dispatchEvent(new CustomEvent('restropos:navigate', { detail: 'menu' }))}>Open menu</button> : undefined}/>}
      </section>
      <aside className="pos-cart-panel"><div className="cart-header"><div><h2>Current order</h2><p>{cartCount} item{cartCount === 1 ? '' : 's'}</p></div><button className="icon-button" title="Clear order" aria-label="Clear order" onClick={() => { if (!cart.length || window.confirm('Clear all items from this order?')) setCart([]); }}><Icon name="trash" size={18}/></button></div>
        <div className="order-type-selector">{orderTypes.map((type) => <button key={type.id} className={orderType === type.id ? 'active' : ''} onClick={() => { setOrderType(type.id); if (type.id === 'delivery') { setDeliveryFee(db.settings.deliveryCharge); if (selectedCustomer) { setAddress(selectedCustomer.address || ''); setPhone(selectedCustomer.phone || ''); } } }}><Icon name={type.icon} size={16}/><span>{type.label}</span></button>)}</div>
        <div className="cart-lines">{cart.length ? cart.map((line) => <article className="cart-line" key={line.id}><div className="cart-line-top"><div className="cart-item-name"><strong>{line.productName}</strong>{line.variantName && <small>{line.variantName}</small>}</div><button className="icon-button danger-icon" aria-label="Remove item" onClick={() => updateQuantity(line.id, 0)}><Icon name="close" size={16}/></button></div><div className="cart-line-bottom"><div className="quantity-control"><button aria-label="Decrease quantity" onClick={() => updateQuantity(line.id, line.quantity - 1)}>−</button><span>{line.quantity}</span><button aria-label="Increase quantity" onClick={() => updateQuantity(line.id, line.quantity + 1)}>+</button></div><strong>{money(line.quantity * line.unitPrice)}</strong></div><input className="cart-item-note" value={line.note || ''} onChange={(e) => updateNote(line.id, e.target.value)} placeholder="Add item note (optional)" /></article>) : <div className="cart-empty"><div className="cart-empty-icon"><Icon name="cart" size={24}/></div><strong>Your order is empty</strong><p>Select items from the menu to get started.</p></div>}</div>
        <form className="checkout-form" onSubmit={finalize}>
          <div className="checkout-details"><label className="field-label compact-label">Customer<select className="select-input" value={customerId} onChange={(e) => { const id = e.target.value; const customer = db.customers.find((item) => item.id === id); setCustomerId(id); if (customer) { setPhone(customer.phone || ''); if (orderType === 'delivery') setAddress(customer.address || ''); } else { setPhone(''); if (orderType === 'delivery') setAddress(''); } }}><option value="">Guest checkout</option>{db.customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.fullName}{customer.phone ? ` · ${customer.phone}` : ''}</option>)}</select></label>
          {orderType === 'delivery' && <><label className="field-label compact-label">Delivery address<textarea className="text-input textarea" rows={2} value={address} onChange={(e) => setAddress(e.target.value)} placeholder={selectedCustomer?.address || 'Enter delivery address'}/></label><div className="form-grid-two"><label className="field-label compact-label">Phone<input className="text-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={selectedCustomer?.phone || 'Contact number'}/></label><label className="field-label compact-label">Delivery fee<input className="text-input" type="number" min="0" step="0.01" value={deliveryFee} onChange={(e) => setDeliveryFee(Math.max(0, Number(e.target.value)))}/></label></div></>}
          <div className="form-grid-two"><label className="field-label compact-label">Discount %<input className="text-input" type="number" min="0" max="100" step="0.1" value={discountPercent} onChange={(e) => setDiscountPercent(Math.min(100, Math.max(0, Number(e.target.value))))}/></label><label className="field-label compact-label">Payment method<select className="select-input" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>{db.settings.paymentMethods.map((method) => <option key={method}>{method}</option>)}</select></label></div>
          <label className="field-label compact-label">Amount received<input className="text-input" type="number" min="0" step="0.01" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} placeholder={totals.total.toFixed(2)}/></label>
          <label className="field-label compact-label">Order notes<textarea className="text-input textarea" rows={1} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional instructions"/></label></div>
          <div className="cart-calculations"><div><span>Subtotal</span><strong>{money(totals.subtotal)}</strong></div>{totals.discountAmount > 0 && <div><span>Discount ({discountPercent}%)</span><strong>− {money(totals.discountAmount)}</strong></div>}{db.settings.taxRate > 0 && <div><span>Tax ({db.settings.taxRate}%)</span><strong>{money(totals.taxAmount)}</strong></div>}{orderType === 'delivery' && <div><span>Delivery</span><strong>{money(totals.deliveryFee)}</strong></div>}<div className="cart-grand-total"><span>Total</span><strong>{money(totals.total)}</strong></div></div>
          {error && <div className="form-error">{error}</div>}
          <button className="button button-primary checkout-button" type="submit" disabled={!cart.length}><span>Complete sale</span><span>{money(totals.total)} <Icon name="arrow" size={16}/></span></button>
        </form>
      </aside>
    </div>
    {variantProduct && <Modal title={`Choose ${variantProduct.name}`} onClose={() => setVariantProduct(null)}><p className="muted">Select an option to add to the order.</p><div className="variant-choice-list">{variantProduct.variants.map((variant) => <button key={variant.id} className={`variant-choice ${selectedVariant === variant.id ? 'selected' : ''}`} disabled={!variant.available} onClick={() => setSelectedVariant(variant.id)}><span className="variant-radio" /><span><strong>{variant.name}</strong>{variant.sku && <small>SKU · {variant.sku}</small>}</span><strong>{money(variant.sellingPrice)}</strong>{!variant.available && <StatusPill value="Unavailable"/>}</button>)}</div><div className="modal-actions"><button className="button button-quiet" onClick={() => setVariantProduct(null)}>Cancel</button><button className="button button-primary" disabled={!selectedVariant} onClick={() => { const variant = variantProduct.variants.find((v) => v.id === selectedVariant); if (variant) addLine(variantProduct, variant); }}>Add to order</button></div></Modal>}
    {receipt && <Modal title="Sale complete" onClose={closeReceipt}><div className="checkout-success"><span className="success-check"><Icon name="check" size={26}/></span><h3>Order saved</h3><p>{receipt.id} is stored in this browser.</p><strong className="success-total">{money(receipt.total)}</strong><div className="receipt-summary-card"><Logo src={db.settings.logoDataUrl}/><div><strong>{db.settings.businessName || 'RestroPOS'}</strong><small>{receipt.items.length} line items · {receipt.paymentStatus}</small></div></div>{tenderedAmount > receipt.total && receipt.paymentMethod === 'Cash' && <div className="change-due">Change due <strong>{money(tenderedAmount - receipt.total)}</strong></div>}<div className="modal-actions"><button className="button button-soft" onClick={() => { if (!printReceipt(receipt, db.settings)) notify('Allow pop-ups to print receipts.', 'error'); }}><Icon name="printer" size={16}/> Print receipt</button><button className="button button-primary" onClick={closeReceipt}>New order</button></div></div></Modal>}
  </div>;
}
