import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { useAuth } from '../lib/auth.jsx';
import { Alert, Button, Field } from '../components/ui.jsx';
import AuthLayout from '../components/AuthLayout.jsx';
import { safeNext } from './SignIn.jsx';

export default function SignUp() {
  const { signup, user } = useAuth();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={next} replace />;

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.name.trim().length < 2) errs.name = 'Enter your name.';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = 'Enter a valid email address.';
    if (form.password.length < 6) errs.password = 'Use at least 6 characters.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setError('');
    try {
      await signup(form.name.trim(), form.email.trim(), form.password);
      try { localStorage.setItem('intro.new', '1'); } catch { /* private mode */ }
      navigate(next, { replace: true });
    } catch (err) {
      if (err.code === 'EMAIL_TAKEN' || err.status === 409) setErrors({ email: 'An account with this email already exists. Sign in instead.' });
      else setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  return (
    <AuthLayout quote="Build the squad you always argued for." sub="Organise an auction, or join one with your team.">
      <h1>Create your account</h1>
      <p className="sub">Free to use. You can organise auctions and join them as a team.</p>
      <form className="stack" onSubmit={submit} noValidate>
        <Alert>{error}</Alert>
        <Field label="Your name" error={errors.name}>{(id) => <input id={id} className="input" autoComplete="name" value={form.name} onChange={set('name')} aria-invalid={!!errors.name} autoFocus />}</Field>
        <Field label="Email" error={errors.email}>{(id) => <input id={id} className="input" type="email" autoComplete="email" value={form.email} onChange={set('email')} aria-invalid={!!errors.email} />}</Field>
        <Field label="Password" hint="At least 6 characters." error={errors.password}>{(id) => <input id={id} className="input" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} aria-invalid={!!errors.password} />}</Field>
        <Button type="submit" variant="primary" size="lg" block loading={busy}>Create account</Button>
      </form>
      <p className="auth-alt">Already have an account? <Link to={`/signin${params.get('next') ? `?next=${encodeURIComponent(next)}` : ''}`}>Sign in</Link></p>
    </AuthLayout>
  );
}
