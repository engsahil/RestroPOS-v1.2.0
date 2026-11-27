import { FormEvent, useState } from 'react';
import { APP_VERSION, type User } from '../types';
import Logo from './Logo';
import Icon from './Icon';
import Modal from './Modal';

type Props = {
  mode: 'signup' | 'login';
  prefill?: string;
  onModeChange: (mode: 'signup' | 'login') => void;
  onSignup: (fullName: string, businessName: string, password: string) => Promise<void>;
  onLogin: (identifier: string, password: string, remember: boolean) => Promise<void>;
};

export default function AuthScreen({ mode, prefill = '', onModeChange, onSignup, onLogin }: Props) {
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [identifier, setIdentifier] = useState(prefill);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showSignupPasswords, setShowSignupPasswords] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError('');
    if (mode === 'signup') {
      if (!fullName.trim() || !businessName.trim()) return setError('Please complete all fields.');
      if (password.length < 8) return setError('Use at least 8 characters for your password.');
      if (password !== confirmPassword) return setError('Passwords do not match.');
    } else if (!identifier.trim() || !password) return setError('Enter your username and password.');
    setBusy(true);
    try {
      if (mode === 'signup') await onSignup(fullName.trim(), businessName.trim(), password);
      else await onLogin(identifier.trim(), password, remember);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to continue. Please try again.');
    } finally { setBusy(false); }
  };

  return <main className="auth-screen">
    <section className="auth-photo" aria-hidden="true">
      <div className="auth-photo-shade" />
      <Logo className="auth-logo" />
    </section>
    <section className="auth-panel">
      <div className="auth-form-wrap">
        {mode === 'signup' ? <>
          <h1>Create Account</h1>
          <p className="auth-subtitle">Get started with RestroPOS</p>
          <form onSubmit={submit} className="auth-form">
            <div className="input-with-icon"><Icon name="user" size={18}/><input aria-label="Full Name" placeholder="Full Name" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} required /></div>
            <div className="input-with-icon"><Icon name="book" size={18}/><input aria-label="Business Name" placeholder="Business Name" autoComplete="organization" value={businessName} onChange={(e) => setBusinessName(e.target.value)} required /></div>
            <div className="input-with-icon"><Icon name="lock" size={18}/><input id="signup-password" aria-label="Password" placeholder="Password" type={showSignupPasswords ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required /><button type="button" className="input-action" aria-label={showSignupPasswords ? 'Hide Password' : 'Show Password'} aria-controls="signup-password signup-confirm-password" aria-pressed={showSignupPasswords} onClick={() => setShowSignupPasswords((visible) => !visible)}><Icon name={showSignupPasswords ? 'eyeoff' : 'eye'} size={16}/></button></div>
            <div className="input-with-icon"><Icon name="lock" size={18}/><input id="signup-confirm-password" aria-label="Confirm Password" placeholder="Confirm Password" type={showSignupPasswords ? 'text' : 'password'} autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required /><button type="button" className="input-action" aria-label={showSignupPasswords ? 'Hide Confirm Password' : 'Show Confirm Password'} aria-controls="signup-password signup-confirm-password" aria-pressed={showSignupPasswords} onClick={() => setShowSignupPasswords((visible) => !visible)}><Icon name={showSignupPasswords ? 'eyeoff' : 'eye'} size={16}/></button></div>
            {error && <div className="form-error" role="alert">{error}</div>}
            <button className="button button-primary auth-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : 'Sign Up'}</button>
          </form>
          <p className="auth-switch">Already have an account? <button type="button" onClick={() => { setError(''); onModeChange('login'); }}>Login</button></p>
        </> : <>
          <h1>Sign In</h1>
          <p className="auth-subtitle">Sign in to your local restaurant workspace</p>
          <form onSubmit={submit} className="auth-form login-form">
            <div className="input-with-icon"><Icon name="mail" size={18}/><input aria-label="Email or Username" placeholder="Email or Username" autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required /></div>
            <div className="input-with-icon"><Icon name="lock" size={18}/><input aria-label="Password" placeholder="Password" type={showLoginPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /><button type="button" className="input-action" onClick={() => setShowLoginPassword((value) => !value)} aria-label={showLoginPassword ? 'Hide password' : 'Show password'}><Icon name={showLoginPassword ? 'eyeoff' : 'eye'} size={16}/></button></div>
            <div className="auth-options"><label className="checkbox-label"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> <span>Remember Me</span></label><button type="button" className="text-link" onClick={() => setForgot(true)}>Forgot Password?</button></div>
            {error && <div className="form-error" role="alert">{error}</div>}
            <button className="button button-primary auth-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : 'Login'}</button>
          </form>
        </>}
      </div>
    </section>
    {forgot && <Modal title="Forgot Password?" onClose={() => setForgot(false)}>
      <p className="muted">Passwords are stored only as secure hashes in this browser and cannot be recovered. Ask an administrator to reset a cashier password from Users.</p>
      <button className="button button-primary full-width" onClick={() => setForgot(false)}>Close</button>
    </Modal>}
    <small className="app-version app-version-corner" aria-label={`RestroPOS version ${APP_VERSION}`}>v{APP_VERSION}</small>
  </main>;
}
