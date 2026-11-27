import { FormEvent, useState } from 'react';
import { APP_VERSION, type BusinessSettings } from '../types';
import { fileToDataUrl } from '../lib/image';
import Logo from './Logo';
import Icon from './Icon';

type Props = { initial: BusinessSettings; onSave: (settings: BusinessSettings) => boolean | void };
export default function SetupScreen({ initial, onSave }: Props) {
  const [settings, setSettings] = useState<BusinessSettings>({ ...initial });
  const [error, setError] = useState('');
  const update = <K extends keyof BusinessSettings>(key: K, value: BusinessSettings[K]) => setSettings((current) => ({ ...current, [key]: value }));
  const submit = (event: FormEvent) => { event.preventDefault(); setError(''); if (!settings.businessName.trim()) return setError('Enter your restaurant name.'); const saved = onSave({ ...settings, businessName: settings.businessName.trim(), setupComplete: true }); if (saved === false) setError('Setup could not be saved. Export a backup or free browser storage, then try again.'); };
  const upload = async (file?: File) => { if (!file) return; try { update('logoDataUrl', await fileToDataUrl(file)); } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load image.'); } };
  return <main className="setup-screen">
    <div className="setup-card">
      <div className="setup-brand"><Logo src={settings.logoDataUrl} /><span>RestroPOS</span></div>
      <div className="setup-heading"><h1>Make it yours</h1><p>Set up your local restaurant workspace.</p></div>
      <form onSubmit={submit} className="setup-form">
        <div className="setup-logo-row"><div className="setup-logo-preview"><Logo src={settings.logoDataUrl}/></div><div><strong>Restaurant logo</strong><p className="muted small">Used on receipts and throughout your workspace.</p><label className="button button-soft button-small upload-label"><Icon name="image" size={16}/> Upload logo<input type="file" accept="image/*" onChange={(e) => void upload(e.target.files?.[0])} hidden /></label></div></div>
        <label className="field-label">Restaurant name<input className="text-input" value={settings.businessName} onChange={(e) => update('businessName', e.target.value)} required autoFocus /></label>
        <div className="form-grid-two"><label className="field-label">Phone<input className="text-input" value={settings.phone} onChange={(e) => update('phone', e.target.value)} placeholder="Phone number" /></label><label className="field-label">Email<input className="text-input" type="email" value={settings.email} onChange={(e) => update('email', e.target.value)} placeholder="Email address" /></label></div>
        <label className="field-label">Address<textarea className="text-input textarea" rows={2} value={settings.address} onChange={(e) => update('address', e.target.value)} placeholder="Restaurant address" /></label>
        <div className="field-label">Appearance<div className="theme-choice-row"><button type="button" className={`theme-choice ${settings.theme === 'light' ? 'selected' : ''}`} onClick={() => update('theme', 'light')}><span className="theme-swatch light-swatch"/>Light</button><button type="button" className={`theme-choice ${settings.theme === 'dark' ? 'selected' : ''}`} onClick={() => update('theme', 'dark')}><span className="theme-swatch dark-swatch"/>Dark</button></div></div>
        {error && <div className="form-error">{error}</div>}
        <button className="button button-primary full-width setup-submit" type="submit">Continue to RestroPOS <Icon name="arrow" size={17}/></button>
      </form>
    </div>
    <small className="app-version app-version-corner" aria-label={`RestroPOS version ${APP_VERSION}`}>v{APP_VERSION}</small>
  </main>;
}
