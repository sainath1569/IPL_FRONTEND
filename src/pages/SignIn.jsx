import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '../lib/auth.jsx';
import { Alert, Button, Field } from '../components/ui.jsx';
import AuthLayout from '../components/AuthLayout.jsx';

export const safeNext = (next) => (next && next.startsWith('/') && !next.startsWith('//') ? next : '/dashboard');

export default function SignIn() {
  const { signin, user } = useAuth();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={next} replace />;

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Enter a valid email address.';
    if (!form.password) errs.password = 'Enter your password.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setError('');
    try {
      await signin(form.email.trim(), form.password);
      navigate(next, { replace: true });
    } catch (err) {
      setError(err.status === 401 || err.status === 400 ? 'That email and password do not match an account.' : err.message);
    } finally {
      setBusy(false);
    }
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  return (
    <AuthLayout>
      <h1>Welcome back</h1>
      <p className="sub">Sign in to manage your auctions and teams.</p>
      <form className="stack" onSubmit={submit} noValidate>
        <Alert>{error}</Alert>
        <Field label="Email" error={errors.email}>{(id) => <input id={id} className="input" type="email" autoComplete="email" value={form.email} onChange={set('email')} aria-invalid={!!errors.email} autoFocus />}</Field>
        <Field label="Password" error={errors.password}>{(id) => <input id={id} className="input" type="password" autoComplete="current-password" value={form.password} onChange={set('password')} aria-invalid={!!errors.password} />}</Field>
        <div style={{ textAlign: 'right', marginTop: -4 }}><Link to="/forgot-password" className="link small">Forgot password?</Link></div>
        <Button type="submit" variant="primary" size="lg" block loading={busy}>Sign in</Button>
      </form>
      <p className="auth-alt">New here? <Link to={`/signup${params.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`}>Create an account</Link></p>
    </AuthLayout>
  );
}
