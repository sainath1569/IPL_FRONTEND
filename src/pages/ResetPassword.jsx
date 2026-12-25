import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CheckCircle2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { Alert, Button, Field } from '../components/ui.jsx';
import AuthLayout from '../components/AuthLayout.jsx';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.password.length < 6) errs.password = 'Use at least 6 characters.';
    if (form.confirm !== form.password) errs.confirm = 'The two passwords do not match.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setError('');
    try {
      await api.post('/auth/reset', { token, password: form.password });
      setDone(true);
    } catch (err) {
      setError(err.status === 400 || err.status === 401 ? 'This reset link has expired or was already used. Request a new one.' : err.message);
    } finally {
      setBusy(false);
    }
  };

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  return (
    <AuthLayout>
      {!token ? (
        <>
          <h1>Link is incomplete</h1>
          <p className="sub">Open the reset link from your email again, or request a new one.</p>
          <Link to="/forgot-password" className="btn btn-primary btn-lg btn-block">Request a new link</Link>
        </>
      ) : done ? (
        <>
          <CheckCircle2 size={40} className="green" />
          <h1>Password changed</h1>
          <p className="sub">Sign in with your new password.</p>
          <Link to="/signin" className="btn btn-primary btn-lg btn-block">Sign in</Link>
        </>
      ) : (
        <>
          <h1>Choose a new password</h1>
          <form className="stack" onSubmit={submit} noValidate>
            <Alert>{error}</Alert>
            {error && <Link to="/forgot-password" className="link small">Request a new link</Link>}
            <Field label="New password" hint="At least 6 characters." error={errors.password}>{(id) => <input id={id} className="input" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} aria-invalid={!!errors.password} autoFocus />}</Field>
            <Field label="Repeat new password" error={errors.confirm}>{(id) => <input id={id} className="input" type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} aria-invalid={!!errors.confirm} />}</Field>
            <Button type="submit" variant="primary" size="lg" block loading={busy}>Save new password</Button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
