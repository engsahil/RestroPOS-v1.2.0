import { FormEvent, useMemo, useState } from 'react';
import type { Category } from '../types';
import { makeId } from '../lib/ids';
import { fileToDataUrl } from '../lib/image';
import Icon from '../components/Icon';
import Modal from '../components/Modal';
import { EmptyState, PageTitle, StatusPill } from './shared';
import type { ModuleProps } from './pageTypes';

const newCategory = (parentId: string | null = null): Category => ({ id: '', name: '', parentId, enabled: true, sortOrder: Date.now(), createdAt: new Date().toISOString() });
export default function CategoriesPage({ db, commit, notify }: ModuleProps) {
  const [editing, setEditing] = useState<Category | null>(null);
  const [draft, setDraft] = useState<Category | null>(null);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [reassignTo, setReassignTo] = useState('');
  const rootCategories = db.categories.filter((cat) => !cat.parentId).sort((a, b) => a.sortOrder - b.sortOrder);
  const sorted = useMemo(() => [...db.categories].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)), [db.categories]);
  const start = (category?: Category, parentId: string | null = null) => { const value = category ? { ...category } : newCategory(parentId); setDraft(value); setEditing(category || null); setError(''); };
  const save = (event: FormEvent) => {
    event.preventDefault(); if (!draft?.name.trim()) return setError('Enter a category name.');
    const duplicate = db.categories.some((cat) => cat.name.toLowerCase() === draft.name.trim().toLowerCase() && cat.parentId === draft.parentId && cat.id !== editing?.id);
    if (duplicate) return setError('A category with this name already exists here.');
    const next: Category = { ...draft, id: editing?.id || makeId('category'), name: draft.name.trim(), sortOrder: draft.sortOrder || Date.now(), createdAt: editing?.createdAt || new Date().toISOString() };
    if (!commit((current) => ({ ...current, categories: editing ? current.categories.map((cat) => cat.id === editing.id ? next : cat) : [...current.categories, next] }))) return;
    setDraft(null); notify(editing ? 'Category updated.' : 'Category created.', 'success');
  };
  const uploadImage = async (file?: File) => { if (!file || !draft) return; try { setDraft({ ...draft, image: await fileToDataUrl(file, 600_000) }); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load image.'); } };
  const startDelete = (category: Category) => { setDeleteTarget(category); setReassignTo(category.parentId || rootCategories.find((item) => item.id !== category.id)?.id || ''); };
  const confirmDelete = () => {
    if (!deleteTarget) return;
    const productCount = db.products.filter((product) => product.categoryId === deleteTarget.id).length;
    if (productCount && !reassignTo) return notify('Choose a category for the assigned products first.', 'error');
    const childIds = db.categories.filter((cat) => cat.parentId === deleteTarget.id).map((cat) => cat.id);
    if ((childIds.length || productCount) && !window.confirm(`Remove “${deleteTarget.name}” and move ${productCount} products${childIds.length ? ` and ${childIds.length} subcategories` : ''}?`)) return;
    if (!commit((current) => ({ ...current, categories: current.categories.filter((cat) => cat.id !== deleteTarget.id).map((cat) => childIds.includes(cat.id) ? { ...cat, parentId: deleteTarget.parentId } : cat), products: current.products.map((product) => product.categoryId === deleteTarget.id ? { ...product, categoryId: reassignTo } : product) }))) return;
    setDeleteTarget(null); notify('Category removed. Related records were reassigned.', 'success');
  };
  const shift = (category: Category, direction: number) => {
    const group = sorted.filter((cat) => cat.parentId === category.parentId);
    const index = group.findIndex((cat) => cat.id === category.id);
    const other = group[index + direction]; if (!other) return;
    const orderA = category.sortOrder; const orderB = other.sortOrder;
    commit((current) => ({ ...current, categories: current.categories.map((cat) => cat.id === category.id ? { ...cat, sortOrder: orderB } : cat.id === other.id ? { ...cat, sortOrder: orderA } : cat) }));
  };
  return <div className="page-content"><PageTitle title="Categories" subtitle="Organize your menu into categories and subcategories." action={<div className="button-row"><button className="button button-soft" onClick={() => start(undefined, rootCategories[0]?.id || null)}><Icon name="plus" size={16}/> Add subcategory</button><button className="button button-primary" onClick={() => start()}><Icon name="plus" size={16}/> Add category</button></div>}/>
    <section className="panel module-panel"><div className="category-summary"><div><span className="summary-icon orange"><Icon name="layers"/></span><strong>{db.categories.length}</strong><small>Total categories</small></div><div><span className="summary-icon green"><Icon name="book"/></span><strong>{db.products.length}</strong><small>Menu items assigned</small></div><div><span className="summary-icon blue"><Icon name="check"/></span><strong>{db.categories.filter((cat) => cat.enabled).length}</strong><small>Enabled categories</small></div></div>
      {sorted.length ? <div className="category-grid">{sorted.map((cat) => { const parent = db.categories.find((item) => item.id === cat.parentId); const count = db.products.filter((p) => p.categoryId === cat.id).length; return <article className={`category-card ${cat.parentId ? 'is-child' : ''}`} key={cat.id}><div className="category-card-image">{cat.image ? <img src={cat.image} alt=""/> : <span><Icon name={cat.parentId ? 'book' : 'layers'} size={24}/></span>}<StatusPill value={cat.enabled ? 'Active' : 'Inactive'}/></div><div className="category-card-body"><div><h3>{cat.name}</h3><p>{parent ? `Subcategory of ${parent.name}` : `${count} assigned products`}</p></div><div className="category-card-actions"><button className="icon-button" title="Move up" onClick={() => shift(cat, -1)}><Icon name="chevron" size={16}/></button><button className="icon-button" title="Edit" onClick={() => start(cat)}><Icon name="edit" size={16}/></button><button className="icon-button danger-icon" title="Delete" onClick={() => startDelete(cat)}><Icon name="trash" size={16}/></button></div></div><div className="category-card-footer"><span>{count} product{count === 1 ? '' : 's'}</span>{!cat.parentId && <button className="text-link" onClick={() => start(undefined, cat.id)}>+ Subcategory</button>}</div></article>; })}</div> : <EmptyState icon="layers" title="No categories yet" body="Create categories to keep your menu organized." action={<button className="button button-primary button-small" onClick={() => start()}>Create category</button>}/>}</section>
    {draft && <Modal title={editing ? 'Edit category' : draft.parentId ? 'Add subcategory' : 'Add category'} onClose={() => setDraft(null)}><form className="form-stack" onSubmit={save}><div className="category-image-preview">{draft.image ? <img src={draft.image} alt="Category preview"/> : <Icon name="image" size={26}/>}<label className="button button-soft button-small upload-label"><Icon name="upload" size={15}/> Choose image<input type="file" accept="image/*" hidden onChange={(e) => void uploadImage(e.target.files?.[0])}/></label></div><label className="field-label">Category name<input className="text-input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} autoFocus required/></label><label className="field-label">Parent category<select className="select-input" value={draft.parentId || ''} onChange={(e) => setDraft({ ...draft, parentId: e.target.value || null })}><option value="">None — top level</option>{rootCategories.filter((cat) => cat.id !== editing?.id).map((cat) => <option value={cat.id} key={cat.id}>{cat.name}</option>)}</select></label><label className="checkbox-label"><input type="checkbox" checked={draft.enabled} onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}/>Category is enabled</label>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="button button-quiet" onClick={() => setDraft(null)}>Cancel</button><button className="button button-primary" type="submit">{editing ? 'Save changes' : 'Create category'}</button></div></form></Modal>}
    {deleteTarget && <Modal title="Delete category" onClose={() => setDeleteTarget(null)}><p className="muted">Products assigned to this category must be moved before it can be removed.</p>{db.products.some((product) => product.categoryId === deleteTarget.id) && <label className="field-label">Move assigned products to<select className="select-input" value={reassignTo} onChange={(e) => setReassignTo(e.target.value)}><option value="">Select category</option>{db.categories.filter((cat) => cat.id !== deleteTarget.id).map((cat) => <option value={cat.id} key={cat.id}>{cat.name}</option>)}</select></label>}<div className="modal-actions"><button className="button button-quiet" onClick={() => setDeleteTarget(null)}>Cancel</button><button className="button button-danger" onClick={confirmDelete}>Delete category</button></div></Modal>}
  </div>;
}
