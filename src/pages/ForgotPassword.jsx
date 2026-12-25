import { useState } from 'react';
import { Link } from 'react-router';
import { MailCheck } from 'lucide-react';
import { api } from '../lib/api.js';
import { Alert, Button, Field } from '../components/ui.jsx';
import AuthLayout from '../components/AuthLayout.jsx';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) { setFieldError('Enter a valid email address.'); return; }
    setFieldError('');
    setBusy(true);
    setError('');
    try {
      await api.post('/auth/forgot', { email: email.trim() });
      setSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout>
      {sent ? (
        <>
          <MailCheck size={40} className="gold" />
          <h1>Check your inbox</h1>
          <p className="sub">If an account exists for <strong>{email}</strong>, we sent a link to reset the password. The link works for 30 minutes.</p>
          <Link to="/signin" className="btn btn-outline btn-lg btn-block">Back to sign in</Link>
        </>
      ) : (
        <>
          <h1>Reset your password</h1>
          <p className="sub">Enter the email you signed up with and we will send you a reset link.</p>
          <form className="stack" onSubmit={submit} noValidate>
            <Alert>{error}</Alert>
            <Field label="Email" error={fieldError}>{(id) => <input id={id} className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!fieldError} autoFocus />}</Field>
            <Button type="submit" variant="primary" size="lg" block loading={busy}>Send reset link</Button>
          </form>
          <p className="auth-alt"><Link to="/signin">Back to sign in</Link></p>
        </>
      )}
    </AuthLayout>
  );
}
