import { FormEvent, useMemo, useState } from 'react';
import type { Product, ProductVariant } from '../types';
import { makeId } from '../lib/ids';
import { fileToDataUrl } from '../lib/image';
import { money } from '../lib/calculations';
import Icon from '../components/Icon';
import Modal from '../components/Modal';
import { EmptyState, PageTitle, SearchInput, StatusPill } from './shared';
import type { ModuleProps } from './pageTypes';

function blankProduct(): Product {
  const now = new Date().toISOString();
  return { id: '', name: '', sku: '', barcode: '', description: '', categoryId: '', sellingPrice: 0, costPrice: 0, variants: [], available: true, active: true, createdAt: now, updatedAt: now };
}

export default function MenuPage({ db, commit, notify }: ModuleProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [editing, setEditing] = useState<Product | null>(null);
  const [draft, setDraft] = useState<Product>(blankProduct());
  const [formOpen, setFormOpen] = useState(false);
  const [error, setError] = useState('');
  const categories = [...db.categories].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  const visible = useMemo(() => db.products.filter((product) => {
    const text = `${product.name} ${product.sku} ${product.barcode || ''} ${product.description || ''}`.toLowerCase();
    return text.includes(query.toLowerCase()) && (category === 'all' || product.categoryId === category);
  }), [db.products, query, category]);
  const startNew = () => { setDraft({ ...blankProduct(), categoryId: categories.find((item) => item.enabled)?.id || '' }); setEditing(null); setError(''); setFormOpen(true); };
  const startEdit = (product: Product) => { setDraft({ ...product, variants: product.variants.map((v) => ({ ...v })) }); setEditing(product); setError(''); setFormOpen(true); };
  const setField = <K extends keyof Product>(key: K, value: Product[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const addVariant = () => setField('variants', [...draft.variants, { id: makeId('var'), name: '', sku: '', sellingPrice: draft.sellingPrice, costPrice: draft.costPrice, available: true }]);
  const updateVariant = (id: string, key: keyof ProductVariant, value: string | number | boolean) => setField('variants', draft.variants.map((variant) => variant.id === id ? { ...variant, [key]: value } : variant));
  const removeVariant = (id: string) => setField('variants', draft.variants.filter((variant) => variant.id !== id));
  const uploadImage = async (file?: File) => { if (!file) return; try { setField('image', await fileToDataUrl(file, 750_000)); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load image.'); } };
  const save = (event: FormEvent) => {
    event.preventDefault(); setError('');
    if (!draft.name.trim()) return setError('Enter a product name.');
    if (!draft.categoryId) return setError('Select a category.');
    if (draft.variants.some((variant) => !variant.name.trim() || variant.sellingPrice < 0)) return setError('Complete each variant name and price.');
    if (!draft.variants.length && (!Number.isFinite(draft.sellingPrice) || draft.sellingPrice < 0)) return setError('Enter a valid selling price.');
    const product: Product = { ...draft, id: editing?.id || makeId('product'), name: draft.name.trim(), sku: draft.sku.trim(), updatedAt: new Date().toISOString(), createdAt: editing?.createdAt || new Date().toISOString() };
    if (!commit((current) => ({ ...current, products: editing ? current.products.map((item) => item.id === editing.id ? product : item) : [...current.products, product] }))) return;
    setEditing(null); setFormOpen(false); notify(editing ? 'Product updated.' : 'Product created.', 'success');
  };
  const remove = (product: Product) => {
    if (!window.confirm(`Delete “${product.name}”? Past sales will keep their saved item details.`)) return;
    if (!commit((current) => ({ ...current, products: current.products.filter((item) => item.id !== product.id) }))) return;
    notify('Product deleted.', 'info');
  };
  const duplicate = (product: Product) => {
    const copy = { ...product, id: makeId('product'), name: `${product.name} copy`, sku: product.sku ? `${product.sku}-COPY` : '', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), variants: product.variants.map((v) => ({ ...v, id: makeId('var'), sku: v.sku ? `${v.sku}-COPY` : '' })) };
    if (commit((current) => ({ ...current, products: [...current.products, copy] }))) notify('Product duplicated.', 'success');
  };
  return <div className="page-content">
    <PageTitle title="Menu" subtitle={`${db.products.length} products in your menu`} action={<button className="button button-primary" onClick={startNew}><Icon name="plus" size={17}/> Add product</button>} />
    <section className="panel module-panel">
      <div className="module-toolbar"><SearchInput value={query} onChange={setQuery} placeholder="Search products, SKU or barcode"/><select className="select-input toolbar-select" value={category} onChange={(e) => setCategory(e.target.value)}><option value="all">All categories</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.parentId ? `↳ ${item.name}` : item.name}</option>)}</select><span className="toolbar-count">{visible.length} results</span></div>
      {visible.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Product</th><th>Category</th><th>SKU</th><th>Price</th><th>Availability</th><th>Status</th><th>Actions</th></tr></thead><tbody>{visible.map((product) => {
        const cat = db.categories.find((item) => item.id === product.categoryId);
        const priceLabel = product.variants.length ? `${money(Math.min(...product.variants.map((v) => v.sellingPrice)))} – ${money(Math.max(...product.variants.map((v) => v.sellingPrice)))}` : money(product.sellingPrice);
        return <tr key={product.id}><td><div className="product-table-cell">{product.image ? <img src={product.image} alt=""/> : <span className="product-placeholder"><Icon name="image" size={18}/></span>}<div><strong className="table-primary">{product.name}</strong><small>{product.variants.length ? `${product.variants.length} options` : product.description || 'Standard item'}</small></div></div></td><td>{cat?.name || 'Unassigned'}</td><td>{product.sku || '—'}</td><td><strong>{priceLabel}</strong></td><td><StatusPill value={product.available ? 'Available' : 'Unavailable'}/></td><td><StatusPill value={product.active ? 'Active' : 'Inactive'}/></td><td><div className="table-actions"><button className="icon-button" title="Duplicate" aria-label="Duplicate product" onClick={() => duplicate(product)}><Icon name="copy" size={17}/></button><button className="icon-button" title="Edit" aria-label="Edit product" onClick={() => startEdit(product)}><Icon name="edit" size={17}/></button><button className="icon-button danger-icon" title="Delete" aria-label="Delete product" onClick={() => remove(product)}><Icon name="trash" size={17}/></button></div></td></tr>;
      })}</tbody></table></div> : <EmptyState icon="book" title={query || category !== 'all' ? 'No products found' : 'Your menu is ready to build'} body={query || category !== 'all' ? 'Try a different search or category.' : 'Add your first menu item to start taking orders.'} action={!query && category === 'all' ? <div className="button-row"><button className="button button-primary button-small" onClick={startNew}>Add a product</button>{!db.categories.length && <button className="button button-soft button-small" onClick={() => window.dispatchEvent(new CustomEvent('restropos:navigate', { detail: 'categories' }))}>Create categories</button>}</div> : undefined}/>}</section>
    {formOpen && <Modal title={editing ? 'Edit product' : 'Add product'} onClose={() => { setEditing(null); setFormOpen(false); }} wide>
      <form className="form-stack" onSubmit={save}>
        <div className="product-form-top"><div className="product-image-preview">{draft.image ? <img src={draft.image} alt="Product preview"/> : <Icon name="image" size={28}/>}</div><label className="button button-soft button-small upload-label"><Icon name="upload" size={15}/> Upload image<input type="file" accept="image/*" hidden onChange={(e) => void uploadImage(e.target.files?.[0])}/></label></div>
        <div className="form-grid-two"><label className="field-label">Product name<input className="text-input" value={draft.name} onChange={(e) => setField('name', e.target.value)} required autoFocus/></label><label className="field-label">Category<select className="select-input" value={draft.categoryId} onChange={(e) => setField('categoryId', e.target.value)} required><option value="">Select category</option>{categories.filter((item) => item.enabled).map((item) => <option key={item.id} value={item.id}>{item.parentId ? `↳ ${item.name}` : item.name}</option>)}</select></label></div>
        <div className="form-grid-three"><label className="field-label">SKU<input className="text-input" value={draft.sku} onChange={(e) => setField('sku', e.target.value)} placeholder="Optional"/></label><label className="field-label">Barcode<input className="text-input" value={draft.barcode || ''} onChange={(e) => setField('barcode', e.target.value)} placeholder="Optional"/></label><label className="field-label">Cost price<input className="text-input" type="number" min="0" step="0.01" value={draft.costPrice} onChange={(e) => setField('costPrice', Number(e.target.value))}/></label></div>
        <label className="field-label">Description<textarea className="text-input textarea" rows={2} value={draft.description || ''} onChange={(e) => setField('description', e.target.value)} placeholder="Short item description"/></label>
        {!draft.variants.length && <label className="field-label">Selling price<input className="text-input" type="number" min="0" step="0.01" value={draft.sellingPrice} onChange={(e) => setField('sellingPrice', Number(e.target.value))} required/></label>}
        <div className="variants-heading"><div><h3>Product options</h3><p>Use sizes or portions when prices vary.</p></div><button type="button" className="button button-soft button-small" onClick={addVariant}><Icon name="plus" size={15}/> Add variant</button></div>
        {draft.variants.map((variant, index) => <div className="variant-editor" key={variant.id}><div className="variant-index">{index + 1}</div><label className="field-label">Option name<input className="text-input" value={variant.name} onChange={(e) => updateVariant(variant.id, 'name', e.target.value)} placeholder="Small, Medium, Large"/></label><label className="field-label">Selling price<input className="text-input" type="number" min="0" step="0.01" value={variant.sellingPrice} onChange={(e) => updateVariant(variant.id, 'sellingPrice', Number(e.target.value))}/></label><label className="field-label">Cost price<input className="text-input" type="number" min="0" step="0.01" value={variant.costPrice} onChange={(e) => updateVariant(variant.id, 'costPrice', Number(e.target.value))}/></label><label className="field-label">SKU<input className="text-input" value={variant.sku} onChange={(e) => updateVariant(variant.id, 'sku', e.target.value)}/></label><label className="variant-availability"><input type="checkbox" checked={variant.available} onChange={(e) => updateVariant(variant.id, 'available', e.target.checked)}/><span>Available</span></label><button type="button" className="icon-button danger-icon variant-remove" aria-label="Remove option" onClick={() => removeVariant(variant.id)}><Icon name="trash" size={17}/></button></div>)}
        <div className="form-inline-checks"><label className="checkbox-label"><input type="checkbox" checked={draft.available} onChange={(e) => setField('available', e.target.checked)}/>Available for sale</label><label className="checkbox-label"><input type="checkbox" checked={draft.active} onChange={(e) => setField('active', e.target.checked)}/>Active</label></div>
        {error && <div className="form-error">{error}</div>}
        <div className="modal-actions"><button type="button" className="button button-quiet" onClick={() => { setEditing(null); setFormOpen(false); }}>Cancel</button><button type="submit" className="button button-primary">{editing ? 'Save changes' : 'Create product'}</button></div>
      </form>
    </Modal>}
  </div>;
}
