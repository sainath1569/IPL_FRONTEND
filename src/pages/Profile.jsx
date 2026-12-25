import { useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { Alert, Button, Field, notify } from '../components/ui.jsx';
import { dateOnly } from '../lib/format.js';

export default function Profile() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [nameErr, setNameErr] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [pw, setPw] = useState({ currentPassword: '', password: '', confirm: '' });
  const [pwErr, setPwErr] = useState({});
  const [pwError, setPwError] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  const saveName = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) { setNameErr('Enter your name.'); return; }
    setNameErr('');
    setSavingName(true);
    try {
      const { user: u } = await api.patch('/auth/me', { name: name.trim() });
      setUser(u);
      notify.success('Name saved');
    } catch (err) {
      setNameErr(err.message);
    } finally {
      setSavingName(false);
    }
  };

  const savePw = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!pw.currentPassword) errs.currentPassword = 'Enter your current password.';
    if (pw.password.length < 6) errs.password = 'Use at least 6 characters.';
    if (pw.confirm !== pw.password) errs.confirm = 'The two passwords do not match.';
    setPwErr(errs);
    if (Object.keys(errs).length) return;
    setSavingPw(true);
    setPwError('');
    try {
      await api.patch('/auth/me', { currentPassword: pw.currentPassword, password: pw.password });
      setPw({ currentPassword: '', password: '', confirm: '' });
      notify.success('Password changed');
    } catch (err) {
      if (err.status === 400 || err.status === 401 || err.code === 'WRONG_PASSWORD') setPwErr({ currentPassword: 'Your current password is not correct.' });
      else setPwError(err.message);
    } finally {
      setSavingPw(false);
    }
  };

  const setP = (k) => (e) => setPw((p) => ({ ...p, [k]: e.target.value }));
  return (
    <div className="container page" style={{ maxWidth: 720 }}>
      <div className="page-head">
        <div>
          <h1>Profile</h1>
          <p className="muted">{user?.email}{user?.createdAt ? ` · member since ${dateOnly(user.createdAt)}` : ''}</p>
        </div>
      </div>
      <div className="stack-lg">
        <form className="card" onSubmit={saveName} noValidate>
          <div className="card-head"><h2>Your name</h2></div>
          <div className="card-pad stack">
            <Field label="Name" hint="Shown to organisers and other teams." error={nameErr}>{(id) => <input id={id} className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />}</Field>
            <div><Button type="submit" variant="primary" loading={savingName} disabled={name.trim() === user?.name}>Save name</Button></div>
          </div>
        </form>
        <form className="card" onSubmit={savePw} noValidate>
          <div className="card-head"><h2>Change password</h2></div>
          <div className="card-pad stack">
            <Alert>{pwError}</Alert>
            <Field label="Current password" error={pwErr.currentPassword}>{(id) => <input id={id} type="password" className="input" value={pw.currentPassword} onChange={setP('currentPassword')} autoComplete="current-password" />}</Field>
            <div className="grid-2">
              <Field label="New password" hint="At least 6 characters." error={pwErr.password}>{(id) => <input id={id} type="password" className="input" value={pw.password} onChange={setP('password')} autoComplete="new-password" />}</Field>
              <Field label="Repeat new password" error={pwErr.confirm}>{(id) => <input id={id} type="password" className="input" value={pw.confirm} onChange={setP('confirm')} autoComplete="new-password" />}</Field>
            </div>
            <div><Button type="submit" variant="primary" loading={savingPw}>Change password</Button></div>
          </div>
        </form>
      </div>
    </div>
  );
}
