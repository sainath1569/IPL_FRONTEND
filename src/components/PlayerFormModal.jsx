import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { Upload } from 'lucide-react';
import { uploadImage } from '../lib/image.js';
import { money, ROLES } from '../lib/format.js';
import { Alert, Button, Field, Modal, PlayerPhoto, Switch } from './ui.jsx';

const EMPTY = { name: '', country: 'India', role: 'Batter', overseas: false, capped: true, age: '', basePrice: 20, imageUrl: '', previousTeams: '' };

export function normaliseRole(v = '') {
  const s = String(v).toLowerCase().replace(/[^a-z]/g, '');
  if (!s) return null;
  if (['wk', 'keeper', 'wicketkeeper', 'wicketkeeperbatter', 'wkbatter', 'wicketkeeperbatsman'].includes(s) || s.includes('keeper')) return 'Wicketkeeper';
  if (s.includes('allround') || s === 'ar') return 'All-rounder';
  if (s.startsWith('bowl')) return 'Bowler';
  if (s.startsWith('bat')) return 'Batter';
  return null;
}

/** Add or edit one player in "My players". `player` null = add. */
export default function PlayerFormModal({ open, player, countries = [], onClose, onSaved }) {
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [overseasTouched, setOverseasTouched] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setError('');
    setOverseasTouched(!!player);
    setForm(player ? {
      name: player.name || '', country: player.country || '', role: player.role || 'Batter', overseas: !!player.overseas,
      capped: !!player.capped, age: player.age ?? '', basePrice: player.basePrice ?? 20, imageUrl: player.imageUrl || '',
      previousTeams: (player.previousTeams || []).join(', '),
    } : EMPTY);
  }, [open, player]);

  const set = (k, v) => setForm((f) => {
    const next = { ...f, [k]: v };
    if (k === 'country' && !overseasTouched) next.overseas = v.trim().toLowerCase() !== 'india';
    return next;
  });

  const submit = async (e) => {
    e?.preventDefault();
    const errs = {};
    if (form.name.trim().length < 2) errs.name = 'Enter the player name.';
    if (!form.country.trim()) errs.country = 'Enter a country.';
    const base = Number(form.basePrice);
    if (!Number.isFinite(base) || base <= 0 || !Number.isInteger(base)) errs.basePrice = 'Enter a whole number of lakhs, e.g. 20 or 200.';
    if (form.age !== '' && (!Number.isInteger(Number(form.age)) || Number(form.age) < 10 || Number(form.age) > 60)) errs.age = 'Enter an age between 10 and 60, or leave it empty.';
    if (form.imageUrl && !/^https?:\/\//i.test(form.imageUrl.trim()) && !/^\/api\/files\//.test(form.imageUrl.trim())) errs.imageUrl = 'Use a full link starting with https://';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const body = {
      name: form.name.trim(), country: form.country.trim(), role: form.role, overseas: !!form.overseas, capped: !!form.capped,
      age: form.age === '' ? null : Number(form.age), basePrice: base, imageUrl: form.imageUrl.trim() || null,
      previousTeams: form.previousTeams.split(',').map((t) => t.trim()).filter(Boolean),
    };
    setBusy(true);
    setError('');
    try {
      const res = player ? await api.patch(`/players/${player.id}`, body) : await api.post('/players', body);
      onSaved(res.player, !player);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={player ? 'Edit player' : 'Add a player'}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" loading={busy} onClick={submit}>{player ? 'Save changes' : 'Add player'}</Button></>}>
      <form className="stack" onSubmit={submit} noValidate>
        <Alert>{error}</Alert>
        <div className="row" style={{ gap: 14 }}>
          <PlayerPhoto src={form.imageUrl} name={form.name} size={56} />
          <Field label="Name" error={errors.name} className="grow">{(id) => <input id={id} className="input" value={form.name} onChange={(e) => set('name', e.target.value)} autoFocus />}</Field>
        </div>
        <div className="grid-2">
          <Field label="Role">{(id) => <select id={id} className="select" value={form.role} onChange={(e) => set('role', e.target.value)}>{ROLES.map((r) => <option key={r}>{r}</option>)}</select>}</Field>
          <Field label="Country" error={errors.country}>{(id) => (
            <>
              <input id={id} className="input" list="country-options" value={form.country} onChange={(e) => set('country', e.target.value)} />
              <datalist id="country-options">{countries.map((c) => <option key={c} value={c} />)}</datalist>
            </>
          )}</Field>
          <Field label="Base price (lakhs)" error={errors.basePrice} hint={Number(form.basePrice) > 0 ? `= ${money(Number(form.basePrice))}` : '100 lakhs = ₹1 Cr'}>
            {(id) => <div className="input-suffix"><input id={id} className="input" type="number" min="1" step="1" inputMode="numeric" value={form.basePrice} onChange={(e) => set('basePrice', e.target.value)} /><span className="suffix">L</span></div>}
          </Field>
          <Field label="Age" hint="Optional" error={errors.age}>{(id) => <input id={id} className="input" type="number" min="10" max="60" inputMode="numeric" value={form.age} onChange={(e) => set('age', e.target.value)} />}</Field>
        </div>
        <div className="row wrap" style={{ gap: 24, padding: '4px 0' }}>
          <Switch checked={form.overseas} onChange={(v) => { setOverseasTouched(true); set('overseas', v); }} label="Overseas player" />
          <Switch checked={form.capped} onChange={(v) => set('capped', v)} label="Capped (played internationally)" />
        </div>
        <Field label="Photo" hint="Upload a photo, or paste a direct image link (it is saved into the app)." error={errors.imageUrl}>{(id) => (
          <div className="row" style={{ gap: 8 }}>
            <input id={id} className="input grow" placeholder="https://… or upload" value={form.imageUrl} onChange={(e) => set('imageUrl', e.target.value)} />
            <label className={`btn btn-outline ${uploading ? 'is-loading' : ''}`} style={{ cursor: 'pointer' }}>
              <Upload /> {uploading ? 'Uploading…' : 'Upload photo'}
              <input type="file" accept="image/*" hidden onChange={async (e) => {
                const f = e.target.files?.[0]; e.target.value = '';
                if (!f) return;
                setUploading(true);
                try { set('imageUrl', `/api/files/${await uploadImage(f, 1000)}`); } catch (err) { setError(err.message); } finally { setUploading(false); }
              }} />
            </label>
          </div>
        )}</Field>
        <Field label="Previous teams" hint="Optional. Separate with commas.">{(id) => <input id={id} className="input" placeholder="CSK, MI" value={form.previousTeams} onChange={(e) => set('previousTeams', e.target.value)} />}</Field>
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
